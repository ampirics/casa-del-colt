from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from lcdc_api import esquemas
from lcdc_api.auth import Db, clave_valida, crear_token
from lcdc_api.modelos import Tienda, Usuario

router = APIRouter(prefix="/v1", tags=["sesion"])


class Credenciales(BaseModel):
    usuario: str
    clave: str


@router.post("/sesion", response_model=esquemas.Sesion)
async def iniciar(datos: Credenciales, db: Db):
    u = await db.get(Usuario, datos.usuario.strip().lower())
    if u is None or not clave_valida(datos.clave, u.clave_hash):
        raise HTTPException(401, "Usuario o clave incorrectos")
    tienda = await db.get(Tienda, u.tienda_id) if u.tienda_id else None
    return esquemas.Sesion(
        token=crear_token(u.usuario), usuario=u.usuario, rol=u.rol,
        tienda=esquemas.TiendaCorta(id=tienda.id, nombre=tienda.nombre) if tienda else None,
    )
