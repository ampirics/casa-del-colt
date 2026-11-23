from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select

from lcdc_api import esquemas, registro
from lcdc_api.auth import Db
from lcdc_api.config import get_settings
from lcdc_api.modelos import TZ, Tienda, Usuario, Vendedor

router = APIRouter(prefix="/v1/registro", tags=["registro"])


class Rnc(BaseModel):
    rnc: str


class Datos(BaseModel):
    rnc: str
    nombre: str = Field(min_length=2)
    telefono: str
    correo: str | None = None
    canal: Literal["app", "web", "whatsapp"] = "app"


class Codigo(BaseModel):
    codigo: str


async def _vendedor(db, t: Tienda) -> esquemas.VendedorCorto:
    v = await db.get(Vendedor, t.vendedor)
    return esquemas.VendedorCorto(nombre=v.nombre, telefono=v.telefono, ruta=v.ruta)


def _enviado(s) -> esquemas.CodigoEnviado:
    demo = s.codigo if get_settings().CONSOLA_DEMO else None
    return esquemas.CodigoEnviado(solicitud=s.id, codigo_enviado_a=registro.telefono_oculto(s.telefono),
                                  vence_en_seg=int(registro.VIGENCIA.total_seconds()),
                                  reenviar_en_seg=int(registro.REENVIO.total_seconds()), codigo_demo=demo)


@router.post("/rnc", response_model=esquemas.RncEncontrado)
async def consultar_rnc(datos: Rnc, db: Db):
    t = await registro.buscar_rnc(db, datos.rnc)
    tiene = await db.scalar(select(Usuario.usuario).where(Usuario.tienda_id == t.id).limit(1))
    return esquemas.RncEncontrado(rnc=registro.rnc_bonito(t.rnc), razon_social=t.nombre, estado_dgii="Activo",
                                  direccion=t.direccion, ciudad=t.ciudad, codigo_cliente=t.codigo_sap,
                                  vendedor=await _vendedor(db, t), ya_tiene_acceso=bool(tiene and t.piloto))


@router.post("", response_model=esquemas.CodigoEnviado, status_code=201)
async def registrarse(datos: Datos, db: Db):
    s = await registro.solicitar(db, datos.rnc, datos.nombre, datos.telefono, datos.correo, datos.canal)
    await db.commit()
    return _enviado(s)


@router.post("/{id}/reenviar", response_model=esquemas.CodigoEnviado)
async def reenviar(id: str, db: Db):
    s = await registro.una(db, id)
    registro.reenviar(db, s)
    await db.commit()
    return _enviado(s)


@router.post("/{id}/verificar", response_model=esquemas.EstadoRegistro)
async def verificar(id: str, datos: Codigo, db: Db):
    s = await registro.una(db, id)
    await registro.verificar(db, s, datos.codigo)
    await db.commit()
    return await estado(id, db)


@router.get("/{id}", response_model=esquemas.EstadoRegistro)
async def estado(id: str, db: Db):
    s = await registro.una(db, id)
    t = await db.get(Tienda, s.tienda_id)
    hecho = s.estado == "aprobada"
    pasos = [
        esquemas.PasoRegistro(paso="enviada", fecha=s.creada.astimezone(TZ), detalle=f"Por {s.canal}"),
        esquemas.PasoRegistro(paso="dgii", fecha=s.creada.astimezone(TZ) if s.estado != "codigo_pendiente" else None,
                              detalle=f"RNC {registro.rnc_bonito(s.rnc)} activo"),
        esquemas.PasoRegistro(paso="credito", fecha=s.revisada.astimezone(TZ) if s.revisada else None,
                              detalle="Revisión del Colt" if not s.motivo else s.motivo),
        esquemas.PasoRegistro(paso="acceso", fecha=s.revisada.astimezone(TZ) if hecho else None,
                              detalle=f"Usuario {s.usuario}" if hecho else "Te avisamos por WhatsApp"),
    ]
    return esquemas.EstadoRegistro(solicitud=s.id, estado=s.estado, tienda=t.nombre, recibida=s.creada.astimezone(TZ),
                                   vendedor=await _vendedor(db, t), historial=pasos)
