"""Consultas de piezas con su existencia total, compartidas por catálogo, carrito y pedido rápido."""

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import esquemas
from lcdc_api.config import get_settings
from lcdc_api.modelos import Existencia, Pieza

POCAS = 5

stock = (
    select(Existencia.codigo, func.sum(Existencia.cantidad).label("total"))
    .group_by(Existencia.codigo)
    .subquery()
)
total_stock = func.coalesce(stock.c.total, 0)


def con_stock() -> Select:
    return select(Pieza, total_stock).outerjoin(stock, stock.c.codigo == Pieza.codigo)


def nivel(cantidad: int) -> str:
    return "sin" if cantidad <= 0 else "pocas" if cantidad <= POCAS else "disponible"


def foto_url(archivo: str) -> str:
    return f"{get_settings().FOTOS_URL}/productos/{archivo}"


def resumen(p: Pieza, cantidad: int) -> esquemas.PiezaResumen:
    return esquemas.PiezaResumen(
        codigo=p.codigo, nombre=p.nombre, marca=p.marca, referencia=p.referencia,
        precio=p.precio, existencia=nivel(cantidad),
        foto=foto_url(p.fotos[0]) if p.fotos else None,
    )


async def resumenes(db: AsyncSession, stmt: Select) -> list[esquemas.PiezaResumen]:
    return [resumen(p, n) for p, n in (await db.execute(stmt)).all()]


async def por_codigo(db: AsyncSession, codigos: list[str]) -> dict[str, tuple[Pieza, int]]:
    filas = await db.execute(con_stock().where(Pieza.codigo.in_(codigos)))
    return {p.codigo: (p, n) for p, n in filas.all()}
