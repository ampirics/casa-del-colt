import httpx
import pytest
from sqlalchemy import select
from test_pedidos import BATERIA, pedir

from lcdc_api import pedidos, sap_simulado
from lcdc_api.db import sesiones
from lcdc_api.modelos import SapOrden


@pytest.fixture
async def pantalla():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=sap_simulado.app), base_url="http://sap") as c:
        yield c


@pytest.mark.parametrize("ruta", ["/", "/ordenes", "/socios?id=santiago", "/articulos?q=LC101689", "/borradores",
                                  "/facturas", "/notas", "/vendedores"])
async def test_las_pantallas_abren(pantalla, ruta):
    r = await pantalla.get(ruta)
    assert r.status_code == 200 and "SAP Business One 9.3 (simulado)" in r.text


async def test_orden_de_venta_y_facturar(cliente, pantalla, correos):
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 2)])).json()
    r = await pantalla.get(f"/ordenes?n={p['orden_sap']}")
    assert p["id"] in r.text and "Luis Almonte" in r.text and "C-00418" in r.text
    r = await pantalla.post(f"/ordenes/{p['orden_sap']}/facturar")
    assert r.status_code == 303
    r = await pantalla.get(r.headers["location"])
    assert "B01 · Crédito fiscal" in r.text and f"Orden de venta {p['orden_sap']}" in r.text
    assert correos and correos[-1]["asunto"].startswith("Factura")


async def test_autorizar_borrador(cliente, pantalla):
    await cliente.entrar("credito@lcdc.demo")
    [a] = (await cliente.pedir("GET", "/v1/bo/aprobaciones")).json()
    datos = {"decision": "aprobado", "comentario": "Abona el viernes"}
    r = await pantalla.post(f"/borradores/{a['pedido']}", data=datos)
    assert r.status_code == 303
    await pedidos.procesar_cola()
    d = (await cliente.pedir("GET", f"/v1/bo/pedidos/{a['pedido']}")).json()
    assert d["estado"] == "aprobado" and d["orden_sap"]
    assert "Autorizado" in (await pantalla.get("/borradores")).text


async def test_comision_al_vendedor_de_planta(cliente, pantalla):
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/comision", json={"valor": "vendedor_de_planta"})
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    async with sesiones()() as db:
        o = await db.scalar(select(SapOrden).where(SapOrden.num_at_card == p["id"]))
    assert o.vendedor == "1"
    assert "Vendedor de planta" in (await pantalla.get("/vendedores")).text
