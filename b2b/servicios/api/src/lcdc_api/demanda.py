"""Demanda no atendida: lo que piden y no hay, para que el Colt sepa qué comprar."""

from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import reloj
from lcdc_api.modelos import Demanda


def registrar(db: AsyncSession, tienda_id: str | None, descripcion: str, codigo: str | None = None,
              en_catalogo: bool = False) -> None:
    """Sin commit: va con la operación que la detecta. Solo cuenta lo que piden las tiendas."""
    if tienda_id and descripcion.strip():
        db.add(Demanda(fecha=reloj.ahora(), tienda_id=tienda_id, descripcion=descripcion.strip()[:200],
                       codigo=codigo, en_catalogo=en_catalogo))
