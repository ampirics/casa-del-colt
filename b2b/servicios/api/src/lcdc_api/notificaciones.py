"""Avisos a la tienda. Van en la misma transacción que la operación que los causa."""

from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import reloj
from lcdc_api.modelos import Notificacion


def avisar(db: AsyncSession, tienda_id: str, tipo: str, titulo: str, texto: str,
           ref: tuple[str, str] | None = None) -> None:
    db.add(Notificacion(tienda_id=tienda_id, tipo=tipo, titulo=titulo, texto=texto, fecha=reloj.ahora(),
                        ref_tipo=ref[0] if ref else None, ref_id=ref[1] if ref else None))
