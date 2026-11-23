"""Sesión de la demo: token firmado con HMAC, sin tabla. Cuentas y clave de prueba en datos/cuentas.json."""

import base64
import hashlib
import hmac
import os
from decimal import Decimal
from typing import Annotated

from fastapi import Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api.config import get_settings
from lcdc_api.db import get_db
from lcdc_api.modelos import Tienda, Usuario

Db = Annotated[AsyncSession, Depends(get_db)]


def hash_clave(clave: str) -> str:
    sal = os.urandom(16)
    return f"{sal.hex()}${hashlib.pbkdf2_hmac('sha256', clave.encode(), sal, 100_000).hex()}"


def clave_valida(clave: str, guardado: str) -> bool:
    sal, h = guardado.split("$")
    calculado = hashlib.pbkdf2_hmac("sha256", clave.encode(), bytes.fromhex(sal), 100_000)
    return hmac.compare_digest(calculado.hex(), h)


def _firma(dato: str) -> str:
    secreto = get_settings().SECRETO_SESION.encode()
    return hmac.new(secreto, dato.encode(), hashlib.sha256).hexdigest()


def crear_token(usuario: str) -> str:
    dato = base64.urlsafe_b64encode(usuario.encode()).decode()
    return f"{dato}.{_firma(dato)}"


def leer_token(token: str) -> str | None:
    dato, _, firma = token.partition(".")
    if not hmac.compare_digest(firma, _firma(dato)):
        return None
    try:
        return base64.urlsafe_b64decode(dato).decode()
    except ValueError:
        return None


async def usuario_opcional(
    db: Db, authorization: Annotated[str | None, Header()] = None
) -> Usuario | None:
    from lcdc_api.piezas import factor_de, fijar_lista

    fijar_lista(Decimal(1))  # el precio de catálogo, salvo que sea una tienda con su lista
    if not authorization or not authorization.startswith("Bearer "):
        return None
    usuario = leer_token(authorization.removeprefix("Bearer ").strip())
    u = await db.get(Usuario, usuario) if usuario else None
    if u is None or not u.activo:
        return None
    if u.tienda_id:
        fijar_lista(await factor_de(db, await db.get(Tienda, u.tienda_id)))
    return u


async def usuario_actual(
    u: Annotated[Usuario | None, Depends(usuario_opcional)],
) -> Usuario:
    if u is None:
        raise HTTPException(401, "Inicia sesión")
    return u


def con_rol(*roles: str):
    async def revisar(u: Annotated[Usuario, Depends(usuario_actual)]) -> Usuario:
        if u.rol not in roles:
            raise HTTPException(403, "Tu rol no tiene acceso a esto")
        return u

    return revisar


TIENDA = ("tienda-dueno", "tienda-comprador")
LCDC = ("lcdc-ventas", "lcdc-credito", "lcdc-almacen", "lcdc-gerencia", "ampirics-admin")

UsuarioTienda = Annotated[Usuario, Depends(con_rol(*TIENDA))]
DuenoTienda = Annotated[Usuario, Depends(con_rol("tienda-dueno"))]
UsuarioLcdc = Annotated[Usuario, Depends(con_rol(*LCDC))]
Gerencia = Annotated[Usuario, Depends(con_rol("lcdc-gerencia", "ampirics-admin"))]
