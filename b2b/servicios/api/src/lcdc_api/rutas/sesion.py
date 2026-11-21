import hmac
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from lcdc_api import adaptadores, esquemas, eventos, reloj
from lcdc_api.auth import Db, clave_valida, crear_token, hash_clave, usuario_actual
from lcdc_api.config import get_settings
from lcdc_api.modelos import Tienda, Usuario

router = APIRouter(prefix="/v1", tags=["sesion"])


class Credenciales(BaseModel):
    usuario: str
    clave: str


@router.post("/sesion", response_model=esquemas.Sesion)
async def iniciar(datos: Credenciales, db: Db):
    u = await _buscar(db, datos.usuario)
    if u is None or not clave_valida(datos.clave, u.clave_hash):
        raise HTTPException(401, "Usuario o clave incorrectos")
    u.ultimo_acceso = reloj.ahora()
    await db.commit()
    return await _sesion(db, u)


async def _buscar(db, usuario: str) -> Usuario | None:
    """Por usuario o por WhatsApp; solo cuentas activas."""
    u = await db.get(Usuario, usuario.strip().lower())
    telefono = "".join(c for c in usuario if c.isdigit())
    if u is None and len(telefono) == 10:
        u = await db.scalar(select(Usuario).where(Usuario.telefono == telefono).limit(1))
    return u if u and u.activo else None


async def _sesion(db, u: Usuario) -> esquemas.Sesion:
    tienda = await db.get(Tienda, u.tienda_id) if u.tienda_id else None
    return esquemas.Sesion(
        token=crear_token(u.usuario), usuario=u.usuario, rol=u.rol,
        tienda=esquemas.TiendaCorta(id=tienda.id, nombre=tienda.nombre) if tienda else None,
    )


class Recuperar(BaseModel):
    usuario: str


@router.post("/sesion/recuperar", response_model=esquemas.Recuperacion)
async def recuperar(datos: Recuperar, db: Db):
    """Manda un código para crear una clave nueva. Responde igual exista o no el usuario."""
    u = await _buscar(db, datos.usuario)
    mensaje = "Si el usuario existe, le enviamos un código de 6 dígitos por WhatsApp y por correo."
    if u is None:
        return esquemas.Recuperacion(mensaje=mensaje, codigo_demo=None)
    u.codigo_recuperacion = f"{secrets.randbelow(10**6):06d}"
    u.recuperacion_vence = reloj.ahora() + timedelta(minutes=10)
    eventos.registrar(db, "registro", f"Código para cambiar la clave de {u.usuario} enviado por WhatsApp")
    await db.commit()
    if "@" in u.usuario:  # también por correo; en la demo llega a la bandeja simulada
        await adaptadores.enviar_correo([u.usuario], "Tu código para cambiar la clave",
                                        f"Tu código es {u.codigo_recuperacion}. Vence en 10 minutos.")
    demo = u.codigo_recuperacion if get_settings().CONSOLA_DEMO else None
    return esquemas.Recuperacion(mensaje=mensaje, codigo_demo=demo)


class Restablecer(BaseModel):
    usuario: str
    codigo: str
    clave: str = Field(min_length=8)


@router.post("/sesion/restablecer", response_model=esquemas.Sesion)
async def restablecer(datos: Restablecer, db: Db):
    u = await _buscar(db, datos.usuario)
    if u is None or not u.codigo_recuperacion or not hmac.compare_digest(datos.codigo.strip(), u.codigo_recuperacion):
        raise HTTPException(400, "Ese código no es")
    if reloj.ahora() > u.recuperacion_vence:
        raise HTTPException(410, "El código venció; pide otro")
    u.clave_hash, u.codigo_recuperacion, u.recuperacion_vence = hash_clave(datos.clave), None, None
    await db.commit()
    return await _sesion(db, u)


class CambioClave(BaseModel):
    actual: str
    nueva: str = Field(min_length=8)


@router.post("/sesion/clave", response_model=esquemas.Hecho)
async def cambiar_clave(datos: CambioClave, u: Annotated[Usuario, Depends(usuario_actual)], db: Db):
    if not clave_valida(datos.actual, u.clave_hash):
        raise HTTPException(400, "La clave actual no es")
    u.clave_hash = hash_clave(datos.nueva)
    await db.commit()
    return esquemas.Hecho(ok=True, mensaje="Clave cambiada")
