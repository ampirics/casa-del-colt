"""Crédito de una tienda. Usado = facturas sin pagar + pedidos abiertos sin facturar (360, sección 5)."""

from datetime import timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import reloj
from lcdc_api.modelos import Factura, Pedido, Regla, Tienda

# Pedidos que ya comprometen crédito. El que espera aprobación todavía no.
ABIERTOS = ("recibido", "aprobado", "en_preparacion", "despachado", "entregado")


async def usado(db: AsyncSession, t: Tienda) -> Decimal:
    facturas = await db.scalar(select(func.coalesce(func.sum(Factura.saldo), 0))
                               .where(Factura.tienda_id == t.id, Factura.tipo == "factura"))
    pedidos = await db.scalar(select(func.coalesce(func.sum(Pedido.total), 0))
                              .where(Pedido.tienda_id == t.id, Pedido.estado.in_(ABIERTOS),
                                     Pedido.factura.is_(None)))
    return Decimal(facturas) + Decimal(pedidos)


async def disponible(db: AsyncSession, t: Tienda) -> Decimal:
    return t.limite - await usado(db, t)


async def tiene_atrasadas(db: AsyncSession, t: Tienda) -> bool:
    """Facturas con saldo de más de N días (los de la regla bloqueo_por_atraso)."""
    regla = await db.get(Regla, "bloqueo_por_atraso")
    limite = reloj.hoy() - timedelta(days=regla.dias or 60)
    vieja = await db.scalar(select(Factura.numero).where(
        Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0, Factura.fecha < limite,
    ).limit(1))
    return vieja is not None


async def bloqueada(db: AsyncSession, t: Tienda) -> bool:
    """Bloqueo por atraso: SAP ya la marcó o tiene facturas atrasadas. Lo apaga la regla."""
    if (await db.get(Regla, "bloqueo_por_atraso")).valor != "on":
        return False
    return t.bloqueada or await tiene_atrasadas(db, t)
