from datetime import date

import pytest
from conftest import CONTRATO, SERVIDOR
from openapi_core.exceptions import OpenAPIError
from openapi_core.testing import MockRequest, MockResponse
from sqlalchemy import select

from lcdc_api.db import sesiones
from lcdc_api.modelos import Factura
from lcdc_api.rutas.cuenta import estado


async def test_sesion(cliente):
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "dueno@rap.demo", "clave": "mala"})
    assert r.status_code == 401
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "dueno@rap.demo", "clave": "Pista2026"})
    assert r.json()["tienda"] == {"id": "rap", "nombre": "Repuestos Rap"}
    admin = {"usuario": "admin@ampirics.demo", "clave": "Pista2026"}
    r = await cliente.pedir("POST", "/v1/sesion", json=admin)
    assert r.json()["tienda"] is None


async def test_token_falso(cliente):
    cliente.token = "ZHVlbm9AcmFwLmRlbW8.firma-falsa"
    assert (await cliente.pedir("GET", "/v1/carrito")).status_code == 401


async def test_catalogo_pide_sesion_para_precios(cliente):
    assert (await cliente.pedir("GET", "/v1/catalogo/piezas")).status_code == 401
    assert (await cliente.pedir("GET", "/v1/catalogo/categorias")).status_code == 200


async def test_selector_de_vehiculo(cliente):
    r = await cliente.pedir("GET", "/v1/catalogo/vehiculos")
    assert r.json() == {"nivel": "marca", "opciones": ["Hyundai", "Mitsubishi"]}
    r = await cliente.pedir("GET", "/v1/catalogo/vehiculos", params={"marca": "Hyundai"})
    assert "Tucson" in r.json()["opciones"]
    r = await cliente.pedir("GET", "/v1/catalogo/vehiculos", params={"marca": "Hyundai", "modelo": "Sonata"})
    assert r.json()["nivel"] == "anio" and "2008" in r.json()["opciones"]
    r = await cliente.pedir("GET", "/v1/catalogo/vehiculos",
                            params={"marca": "Hyundai", "modelo": "Sonata", "anio": 2008})
    assert r.json()["nivel"] == "motor" and r.json()["opciones"]


async def test_busqueda_y_detalle(cliente):
    await cliente.entrar("compras@rap.demo")
    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"q": "LC101689"})
    assert r.json()["total"] == 1
    assert r.json()["piezas"][0]["nombre"] == "Bateria Mega Tron Plus MTP-24 INTERSTATE"
    assert r.json()["piezas"][0]["precio"] == 8000

    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"vehiculo": "Mitsubishi|Galant|2000"})
    galant = r.json()
    assert galant["total"] > 20 and len(galant["piezas"]) == 20
    r = await cliente.pedir("GET", "/v1/catalogo/piezas",
                            params={"vehiculo": "Mitsubishi|Galant|2000", "pagina": 2})
    assert r.json()["piezas"][0] != galant["piezas"][0]

    for nivel in ("disponible", "pocas", "sin"):
        r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"existencia": nivel})
        assert {p["existencia"] for p in r.json()["piezas"]} == {nivel}

    codigo = next(p["codigo"] for p in galant["piezas"] if p["foto"])
    d = (await cliente.pedir("GET", f"/v1/catalogo/piezas/{codigo}")).json()
    assert d["fotos"][0].startswith("http://localhost:4180/productos/")
    assert {a["almacen"] for a in d["almacenes"]} == {"Duarte", "Santiago"}
    assert d["compatibilidad"][0].startswith("Mitsubishi Galant")
    assert codigo not in [a["codigo"] for a in d["alternativas"]]
    assert (await cliente.pedir("GET", "/v1/catalogo/piezas/NO-EXISTE")).status_code == 404


async def test_carrito(cliente):
    await cliente.entrar("dueno@rap.demo")
    r = await cliente.pedir("PUT", "/v1/carrito/lineas/LC101689", json={"cantidad": 4})
    c = r.json()
    assert c["subtotal"] == 32000 and c["itbis"] == 5760 and c["total"] == 37760
    assert c["pasa_del_disponible_por"] == 0  # Rap tiene 82,400 disponibles

    c = (await cliente.pedir("PUT", "/v1/carrito/lineas/LC101689", json={"cantidad": 10})).json()
    assert len(c["lineas"]) == 1 and c["lineas"][0]["cantidad"] == 10
    assert c["pasa_del_disponible_por"] == pytest.approx(94400 - 82400)

    sin = (await cliente.pedir("GET", "/v1/catalogo/piezas", params={"existencia": "sin"})).json()
    codigo = sin["piezas"][0]["codigo"]
    c = (await cliente.pedir("PUT", f"/v1/carrito/lineas/{codigo}", json={"cantidad": 1})).json()
    assert next(x for x in c["lineas"] if x["pieza"]["codigo"] == codigo)["por_confirmar"] is True

    c = (await cliente.pedir("DELETE", "/v1/carrito/lineas/LC101689")).json()
    assert [x["pieza"]["codigo"] for x in c["lineas"]] == [codigo]
    r = await cliente.pedir("PUT", "/v1/carrito/lineas/NO-EXISTE", json={"cantidad": 1})
    assert r.status_code == 404


async def test_carrito_no_es_para_el_colt(cliente):
    await cliente.entrar("ventas@lcdc.demo")
    assert (await cliente.pedir("GET", "/v1/carrito")).status_code == 403


async def test_piezas_sin_existencia_no_permitir(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/piezas_sin_existencia", json={"valor": "no_permitir"})
    await cliente.entrar("dueno@rap.demo")
    sin = (await cliente.pedir("GET", "/v1/catalogo/piezas", params={"existencia": "sin"})).json()
    r = await cliente.pedir("PUT", f"/v1/carrito/lineas/{sin['piezas'][0]['codigo']}", json={"cantidad": 1})
    assert r.status_code == 409


async def test_pedido_rapido(cliente):
    await cliente.entrar("compras@rap.demo")
    sin = (await cliente.pedir("GET", "/v1/catalogo/piezas", params={"existencia": "sin"})).json()
    r = await cliente.pedir("POST", "/v1/pedidos/rapido/validar", json={"lineas": [
        {"codigo": "lc101689", "cantidad": 1},
        {"codigo": "XX999", "cantidad": 2},
        {"codigo": sin["piezas"][0]["codigo"], "cantidad": 1},
    ]})
    a, b, c = r.json()
    assert a["resultado"] == "encontrado" and a["codigo"] == "LC101689"
    assert b == {"codigo": "XX999", "cantidad": 2, "resultado": "no_existe"}
    assert c["resultado"] == "sin_existencia"


async def test_credito_y_facturas(cliente):
    await cliente.entrar("dueno@rap.demo")
    c = (await cliente.pedir("GET", "/v1/cuenta/credito")).json()
    assert c == {"limite": 350000, "usado": 267600, "disponible": 82400, "plazo_dias": 30,
                 "bloqueada": False, "facturas_vencidas": 0}
    # Usado = facturas con saldo + el pedido de anoche que sigue abierto.
    f = (await cliente.pedir("GET", "/v1/cuenta/facturas", params={"estado": "pendiente"})).json()
    abiertos = [p for p in (await cliente.pedir("GET", "/v1/pedidos")).json() if p["factura"] is None
                and p["estado"] not in ("rechazado", "en_espera_de_credito")]
    assert sum(x["saldo"] for x in f) + sum(p["total"] for p in abiertos) == pytest.approx(267600)
    assert all(x["estado"] == "pendiente" for x in f)

    await cliente.entrar("compras@rap.demo")
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).status_code == 403


async def test_tienda_bloqueada_tiene_vencidas():
    # Las cuentas de demo son de Rap; Santiago se revisa directo en la base.
    async with sesiones()() as db:
        fs = (await db.scalars(select(Factura).where(Factura.tienda_id == "santiago"))).all()
    assert any(estado(f, date.today()) == "vencida" and (date.today() - f.fecha).days > 60 for f in fs)


def test_el_contrato_rechaza_otra_forma():
    """Si esto falla, la validación contra el contrato no está haciendo nada."""
    pedido = MockRequest(SERVIDOR, "get", "/v1/cuenta/credito")
    with pytest.raises(OpenAPIError):
        CONTRATO.validate_response(pedido, MockResponse(b'{"limite": "mucho"}'))


async def test_reglas(cliente):
    await cliente.entrar("ventas@lcdc.demo")
    reglas = (await cliente.pedir("GET", "/v1/bo/reglas")).json()
    assert len(reglas) == 16
    assert next(r for r in reglas if r["clave"] == "bloqueo_por_atraso")["dias"] == 60
    assert (await cliente.pedir("PUT", "/v1/bo/reglas/precios_visibles",
                                json={"valor": "publico"})).status_code == 403

    await cliente.entrar("gerencia@lcdc.demo")
    r = await cliente.pedir("PUT", "/v1/bo/reglas/precios_visibles", json={"valor": "talvez"})
    assert r.status_code == 422
    r = await cliente.pedir("PUT", "/v1/bo/reglas/precios_visibles", json={"valor": "publico"})
    assert r.json()["valor"] == "publico"
    cliente.token = None
    assert (await cliente.pedir("GET", "/v1/catalogo/piezas")).status_code == 200


async def test_ruta_sin_construir_sin_servidor_falso(cliente):
    assert (await cliente.pedir("GET", "/v1/no-existe")).status_code == 404
