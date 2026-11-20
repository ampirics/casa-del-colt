from datetime import date
from typing import Literal

from fastapi import APIRouter
from sqlalchemy import select

from lcdc_api import esquemas, reloj
from lcdc_api.auth import Db, DuenoTienda
from lcdc_api.credito import bloqueada, usado
from lcdc_api.facturacion import url_pdf
from lcdc_api.modelos import Factura, Tienda

router = APIRouter(prefix="/v1/cuenta", tags=["cuenta"])


def estado(f: Factura, hoy: date) -> str:
    if f.saldo <= 0:
        return "pagada"
    return "vencida" if f.vence < hoy else "pendiente"


async def facturas_de(db, tienda_id: str) -> list[esquemas.Factura]:
    filas = await db.scalars(select(Factura).where(Factura.tienda_id == tienda_id)
                             .order_by(Factura.fecha.desc(), Factura.numero.desc()))
    hoy = reloj.hoy()
    return [esquemas.Factura(numero=f.numero, tipo=f.tipo, fecha=f.fecha, vence=f.vence,
                             monto=f.monto, saldo=f.saldo, estado=estado(f, hoy), pdf=url_pdf(f.numero))
            for f in filas]


@router.get("/credito", response_model=esquemas.Credito)
async def credito(u: DuenoTienda, db: Db):
    t = await db.get(Tienda, u.tienda_id)
    vencidas = sum(f.estado == "vencida" for f in await facturas_de(db, t.id))
    en_uso = await usado(db, t)
    return esquemas.Credito(limite=t.limite, usado=en_uso, disponible=t.limite - en_uso,
                            plazo_dias=t.plazo_dias, bloqueada=await bloqueada(db, t),
                            facturas_vencidas=vencidas)


@router.get("/facturas", response_model=list[esquemas.Factura])
async def facturas(u: DuenoTienda, db: Db,
                   estado: Literal["pendiente", "vencida", "pagada"] | None = None):
    lista = await facturas_de(db, u.tienda_id)
    return [f for f in lista if estado is None or f.estado == estado]
