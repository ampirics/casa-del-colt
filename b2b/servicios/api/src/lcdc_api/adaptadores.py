"""Adaptadores de sistemas externos. Con ADAPTADOR_SAP=simulado se habla con el SAP simulado del 4140."""

import httpx

from lcdc_api.config import get_settings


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
