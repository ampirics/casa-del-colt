"""Crédito de una tienda. Usado = facturas sin pagar + pedidos abiertos sin facturar (360, sección 5)."""

from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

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


async def bloqueada(db: AsyncSession, t: Tienda) -> bool:
    """Bloqueo por atraso: SAP ya la marcó o tiene facturas con saldo de más de N días. Lo apaga la regla."""
    regla = await db.get(Regla, "bloqueo_por_atraso")
    if regla.valor != "on":
        return False
    if t.bloqueada:
        return True
    limite = date.today() - timedelta(days=regla.dias or 60)
    vieja = await db.scalar(select(Factura.numero).where(
        Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0, Factura.fecha < limite,
    ).limit(1))
    return vieja is not None
