"""Consultas de piezas con su existencia total, compartidas por catálogo, carrito y pedido rápido."""

from contextvars import ContextVar
from decimal import Decimal

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import esquemas
from lcdc_api.config import get_settings
from lcdc_api.modelos import Existencia, Pieza, Regla

POCAS = 5
# Listas de precios de SAP, como factor sobre el precio del catálogo (SIM-SAP-04: 4,200 / 4,410 / 4,830 / 5,480).
LISTAS = {"Mayoreo 2": Decimal("1.00"), "Mayoreo 3": Decimal("1.05"), "Taller 1": Decimal("1.15"),
          "Detalle": Decimal("1.305")}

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
        precio=precio(p), existencia=nivel(cantidad),
        foto=foto_url(p.fotos[0]) if p.fotos else None,
    )


async def resumenes(db: AsyncSession, stmt: Select) -> list[esquemas.PiezaResumen]:
    return [resumen(p, n) for p, n in (await db.execute(stmt)).all()]


async def por_codigo(db: AsyncSession, codigos: list[str]) -> dict[str, tuple[Pieza, int]]:
    filas = await db.execute(con_stock().where(Pieza.codigo.in_(codigos)))
    return {p.codigo: (p, n) for p, n in filas.all()}


# El factor de la lista de precios de quien consulta. Lo fija la sesión de una tienda o el pedido que se crea.
_factor: ContextVar[Decimal] = ContextVar("factor_de_lista", default=Decimal(1))


def fijar_lista(factor: Decimal) -> None:
    _factor.set(factor)


def precio(p: Pieza) -> Decimal:
    return (p.precio * _factor.get()).quantize(Decimal("0.01"))


async def factor_de(db: AsyncSession, t) -> Decimal:
    """Con la regla listas_de_precios en por_tipo_de_cliente, cada tienda paga su lista; si no, todos Mayoreo 2."""
    if (await db.get(Regla, "listas_de_precios")).valor != "por_tipo_de_cliente":
        return Decimal(1)
    return LISTAS.get(t.lista_precios, Decimal(1))
