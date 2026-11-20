from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from lcdc_api import esquemas
from lcdc_api.auth import Db, Gerencia, UsuarioLcdc
from lcdc_api.modelos import Regla

router = APIRouter(prefix="/v1/bo", tags=["backoffice"])


class Valor(BaseModel):
    valor: str


def a_esquema(r: Regla) -> esquemas.Regla:
    return esquemas.Regla(clave=r.clave, nombre=r.nombre, descripcion=r.descripcion,
                          opciones=r.opciones, valor=r.valor, dias=r.dias)


@router.get("/reglas", response_model=list[esquemas.Regla])
async def reglas(_: UsuarioLcdc, db: Db):
    return [a_esquema(r) for r in await db.scalars(select(Regla).order_by(Regla.clave))]


@router.put("/reglas/{clave}", response_model=esquemas.Regla)
async def cambiar(clave: str, datos: Valor, _: Gerencia, db: Db):
    r = await db.get(Regla, clave)
    if r is None:
        raise HTTPException(404, "No existe esa regla")
    if datos.valor not in r.opciones:
        raise HTTPException(422, f"Valor no válido; opciones: {', '.join(r.opciones)}")
    r.valor = datos.valor
    await db.commit()
    return a_esquema(r)
