"""Eventos para el registro en vivo de la consola de la demo. Van en la misma transacción que la operación."""

from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import reloj
from lcdc_api.modelos import Evento

TIPOS = ("pedido", "credito", "almacen", "sap", "correo", "pago", "devolucion", "regla", "registro",
         "whatsapp", "demo")


def registrar(db: AsyncSession, tipo: str, texto: str, destacado: bool = False) -> None:
    db.add(Evento(fecha=reloj.ahora(), tipo=tipo, texto=texto, destacado=destacado))
