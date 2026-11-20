"""Adaptadores de sistemas externos. En la demo todos hablan con los simuladores: SAP (4140), Azul (4150)
y la bandeja de correo (SMTP 4161)."""

import asyncio
import logging
import smtplib
from decimal import Decimal
from email.message import EmailMessage

import httpx

from lcdc_api.config import get_settings

log = logging.getLogger(__name__)


class SapNoDisponible(Exception):
    pass


def cliente_sap() -> httpx.AsyncClient:
    s = get_settings()
    if s.ADAPTADOR_SAP != "simulado":
        # shortcut: solo existe el simulado; el real va con el puente dentro de la red del Colt.
        raise NotImplementedError(f"ADAPTADOR_SAP={s.ADAPTADOR_SAP} todavía no existe")
    return httpx.AsyncClient(base_url=s.SAP_URL, timeout=5)


async def crear_orden_de_venta(orden: dict) -> str:
    """Devuelve el número de la orden en SAP. SapNoDisponible si SAP no responde o la rechaza."""
    try:
        async with cliente_sap() as c:
            r = await c.post("/b1s/v1/Orders", json=orden)
            r.raise_for_status()
            return str(r.json()["DocNum"])
    except httpx.HTTPStatusError as e:
        raise SapNoDisponible(f"SAP respondió {e.response.status_code}: {e.response.text[:200]}") from e
    except httpx.HTTPError as e:
        raise SapNoDisponible(f"Sin conexión con SAP: {type(e).__name__}") from e


async def poner_sap_en_linea(en_linea: bool) -> None:
    async with cliente_sap() as c:
        (await c.put("/estado", json={"en_linea": en_linea})).raise_for_status()


# --- Azul ---------------------------------------------------------------------------------------

class PasarelaNoDisponible(Exception):
    pass


def cliente_azul() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=get_settings().AZUL_URL, timeout=5)


async def abrir_pagina_de_pago(pago: str, monto: Decimal, descripcion: str) -> str:
    """Abre la sesión en la pasarela y devuelve la dirección que abre el cliente."""
    try:
        async with cliente_azul() as c:
            r = await c.post("/sesiones", json={"pago": pago, "monto": str(monto), "descripcion": descripcion})
            r.raise_for_status()
    except httpx.HTTPError as e:
        raise PasarelaNoDisponible(f"La pasarela no responde: {type(e).__name__}") from e
    return get_settings().AZUL_URL_PUBLICA + r.json()["ruta"]


# --- Correo -------------------------------------------------------------------------------------

def _enviar_smtp(mensaje: EmailMessage) -> None:
    s = get_settings()
    with smtplib.SMTP(s.SMTP_HOST, s.SMTP_PORT, timeout=5) as smtp:
        smtp.send_message(mensaje)


async def enviar_correo(para: list[str], asunto: str, texto: str,
                        adjuntos: list[tuple[str, bytes]] = ()) -> bool:
    """Un aviso que no sale no frena la operación: se registra y se sigue. adjuntos: (nombre.pdf, bytes)."""
    m = EmailMessage()
    m["From"] = get_settings().CORREO_REMITENTE
    m["To"] = ", ".join(para)
    m["Subject"] = asunto
    m.set_content(texto)
    for nombre, datos in adjuntos:
        m.add_attachment(datos, maintype="application", subtype="pdf", filename=nombre)
    try:
        await asyncio.to_thread(_enviar_smtp, m)
        return True
    except OSError:
        log.exception("No salió el correo %r", asunto)
        return False
