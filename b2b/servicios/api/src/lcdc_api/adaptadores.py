"""Adaptadores de sistemas externos. En la demo todos hablan con los simuladores: SAP (4140), Azul (4150)
y la bandeja de correo (SMTP 4161)."""

import asyncio
import logging
import smtplib
import time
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


async def abrir_pagina_de_pago(pago: str, monto: Decimal, descripcion: str, cliente: str | None = None) -> str:
    """Abre la sesión en la pasarela y devuelve la dirección que abre el cliente."""
    try:
        async with cliente_azul() as c:
            r = await c.post("/sesiones", json={"pago": pago, "monto": str(monto), "descripcion": descripcion,
                                                "cliente": cliente})
            r.raise_for_status()
    except httpx.HTTPError as e:
        raise PasarelaNoDisponible(f"La pasarela no responde: {type(e).__name__}") from e
    return get_settings().AZUL_URL_PUBLICA + r.json()["ruta"]


async def tarjetas_guardadas(cliente: str) -> list[dict]:
    try:
        async with cliente_azul() as c:
            r = await c.get("/tarjetas", params={"cliente": cliente})
            r.raise_for_status()
            return r.json()
    except httpx.HTTPError as e:
        raise PasarelaNoDisponible(f"La pasarela no responde: {type(e).__name__}") from e


async def borrar_tarjeta(cliente: str, token: str) -> bool:
    try:
        async with cliente_azul() as c:
            r = await c.delete(f"/tarjetas/{token}", params={"cliente": cliente})
            return r.status_code == 204
    except httpx.HTTPError as e:
        raise PasarelaNoDisponible(f"La pasarela no responde: {type(e).__name__}") from e


async def registrar_pago_en_sap(pago: dict) -> str:
    """Pago recibido en SAP (IncomingPayments). Devuelve su número; SapNoDisponible si no responde."""
    try:
        async with cliente_sap() as c:
            r = await c.post("/b1s/v1/IncomingPayments", json=pago)
            r.raise_for_status()
            return str(r.json()["DocNum"])
    except httpx.HTTPStatusError as e:
        raise SapNoDisponible(f"SAP respondió {e.response.status_code}") from e
    except httpx.HTTPError as e:
        raise SapNoDisponible(f"Sin conexión con SAP: {type(e).__name__}") from e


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


async def estado_de_sap() -> dict:
    """En línea, apagado desde la consola o sin respuesta; con la latencia medida."""

    inicio = time.perf_counter()
    try:
        async with cliente_sap() as c:
            r = await c.get("/estado")
            r.raise_for_status()
            en_linea = r.json()["en_linea"]
    except (httpx.HTTPError, KeyError):
        return {"estado": "caido", "latencia_ms": None}
    ms = round((time.perf_counter() - inicio) * 1000)
    return {"estado": ("lento" if ms > 1500 else "en_linea") if en_linea else "caido", "latencia_ms": ms}


def cliente_correo() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=get_settings().MAILPIT_URL, timeout=5)


async def correos_enviados(limite: int = 50) -> list[dict]:
    """Lo que llegó a la bandeja simulada (Mailpit), del más nuevo al más viejo."""
    try:
        async with cliente_correo() as c:
            r = await c.get("/api/v1/messages", params={"limit": limite})
            r.raise_for_status()
            return r.json().get("messages", [])
    except httpx.HTTPError:
        return []


async def correo(id_: str) -> dict | None:
    try:
        async with cliente_correo() as c:
            r = await c.get(f"/api/v1/message/{id_}")
            r.raise_for_status()
            return r.json()
    except httpx.HTTPError:
        return None


async def responde(url: str) -> tuple[str, int | None]:
    """Estado de un servicio por HTTP: ok, lento o caido."""

    inicio = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            await c.get(url)
    except httpx.HTTPError:
        return "caido", None
    ms = round((time.perf_counter() - inicio) * 1000)
    return ("lento" if ms > 1500 else "ok"), ms
