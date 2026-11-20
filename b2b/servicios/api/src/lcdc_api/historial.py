"""Lo que una tienda compra de costumbre, a partir de sus pedidos. Lo usan el inicio, el asistente y el bot."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import reloj
from lcdc_api.modelos import Pedido, PedidoLinea

VENTANA_DIAS = 120


@dataclass
class Frecuente:
    codigo: str
    veces: int  # en cuántos pedidos aparece
    cantidad_habitual: int
    cada_dias: int
    ultimo: datetime

    @property
    def ultimo_hace_dias(self) -> int:
        return (reloj.ahora() - self.ultimo).days

    @property
    def frecuencia(self) -> str:
        return f"cada {self.cada_dias} días · {self.cantidad_habitual} und."


async def frecuentes(db: AsyncSession, tienda_id: str) -> list[Frecuente]:
    """Piezas que la tienda pidió en al menos dos pedidos de los últimos 120 días, la más pedida primero."""
    desde = reloj.ahora() - timedelta(days=VENTANA_DIAS)
    filas = (await db.execute(
        select(PedidoLinea.codigo, PedidoLinea.cantidad, Pedido.recibido)
        .join(Pedido, Pedido.numero == PedidoLinea.pedido)
        .where(Pedido.tienda_id == tienda_id, Pedido.estado != "rechazado", Pedido.recibido >= desde)
    )).all()
    por_codigo: dict[str, list[tuple[int, datetime]]] = defaultdict(list)
    for codigo, cantidad, fecha in filas:
        por_codigo[codigo].append((cantidad, fecha))
    salida = []
    for codigo, compras in por_codigo.items():
        if len(compras) < 2:
            continue
        fechas = sorted(f for _, f in compras)
        cada = max(1, round((fechas[-1] - fechas[0]).days / (len(fechas) - 1)))
        habitual = round(sum(c for c, _ in compras) / len(compras))
        salida.append(Frecuente(codigo, len(compras), habitual, cada, fechas[-1]))
    return sorted(salida, key=lambda f: (-f.veces, f.codigo))


async def le_falta(db: AsyncSession, tienda_id: str) -> list[Frecuente]:
    """Frecuentes que ya pasaron su ciclo sin pedirse otra vez."""
    return [f for f in await frecuentes(db, tienda_id) if f.ultimo_hace_dias >= f.cada_dias]
