"""Reloj de la plataforma y estado de la consola de la demo.

La consola adelanta el reloj para mostrar vencimientos y bloqueos sin esperar, y puede pausar la cola de SAP.
Viven en la tabla demo_estado; el reloj se guarda también en memoria y la API lo carga al arrancar.
shortcut: un solo proceso de API lee el desplazamiento; con varios procesos habría que leerlo en cada pedido.
"""

from datetime import date, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api.modelos import TZ, DemoEstado

_desplazamiento = timedelta(0)


def ahora() -> datetime:
    return datetime.now(TZ) + _desplazamiento


def hoy() -> date:
    return ahora().date()


async def estado(db: AsyncSession) -> DemoEstado:
    e = await db.get(DemoEstado, 1)
    if e is None:
        e = DemoEstado(id=1, minutos=0, cola_pausada=False)
        db.add(e)
        await db.flush()
    return e


async def cargar(db: AsyncSession) -> None:
    global _desplazamiento
    _desplazamiento = timedelta(minutes=(await estado(db)).minutos)


async def adelantar(db: AsyncSession, minutos: int) -> None:
    global _desplazamiento
    e = await estado(db)
    e.minutos += minutos
    _desplazamiento = timedelta(minutes=e.minutos)


def reiniciar() -> None:
    global _desplazamiento
    _desplazamiento = timedelta(0)
