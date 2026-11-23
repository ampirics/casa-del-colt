from datetime import datetime, timedelta

import httpx
import pytest
from sqlalchemy import select

from lcdc_api import pedidos, sap_simulado
from lcdc_api.db import sesiones
from lcdc_api.modelos import IntegracionEvento, Tienda

BATERIA = "LC101689"  # RD$ 8,000 + ITBIS = 9,440


async def pedir(cliente, usuario, lineas, canal="app"):
    await cliente.entrar(usuario)
    for codigo, cantidad in lineas:
        r = await cliente.pedir("PUT", f"/v1/carrito/lineas/{codigo}", json={"cantidad": cantidad})
        assert r.status_code == 200, r.text
    return await cliente.pedir("POST", "/v1/pedidos", json={"canal": canal})


async def demo(cliente, accion, **extra):
    await cliente.entrar("admin@ampirics.demo")
    r = await cliente.pedir("POST", "/v1/demo/acciones", json={"accion": accion, **extra})
    assert r.status_code == 200, r.text
    return r.json()


async def stock_duarte(cliente, codigo):
    d = (await cliente.pedir("GET", f"/v1/catalogo/piezas/{codigo}")).json()
    return next(a["cantidad"] for a in d["almacenes"] if a["almacen"] == "Duarte")


async def test_pedido_entra_a_sap(cliente):
    await cliente.entrar("dueno@rap.demo")
    antes = await stock_duarte(cliente, BATERIA)
    r = await pedir(cliente, "dueno@rap.demo", [(BATERIA, 2)])
    assert r.status_code == 201
    p = r.json()
    assert p["id"].startswith(f"P-{pedidos.ahora():%y}-")
    assert (p["estado"], p["en_cola"]) == ("aprobado", False) and int(p["orden_sap"]) >= 500200
    assert [h["estado"] for h in p["historial"]] == ["recibido", "aprobado"]
    assert p["total"] == 18880 and p["tienda"] == "Repuestos Rap" and p["almacen"] == "Duarte"

    assert (await cliente.pedir("GET", "/v1/carrito")).json()["lineas"] == []
    assert (await cliente.pedir("GET", "/v1/pedidos")).json()[0]["id"] == p["id"]  # el más reciente primero
    assert (await cliente.pedir("GET", f"/v1/pedidos/{p['id']}")).json()["orden_sap"] == p["orden_sap"]
    credito = (await cliente.pedir("GET", "/v1/cuenta/credito")).json()
    assert credito["usado"] == 267600 + 18880 and credito["disponible"] == 82400 - 18880
    assert await stock_duarte(cliente, BATERIA) == antes - 2


async def test_sap_caido_el_pedido_espera_en_la_cola(cliente):
    await demo(cliente, "tumbar_sap")
    p = (await pedir(cliente, "compras@rap.demo", [(BATERIA, 1)])).json()
    assert (p["estado"], p["orden_sap"], p["en_cola"]) == ("recibido", None, True)
    assert await pedidos.procesar_cola() == 0  # el reintento espera su turno

    r = await demo(cliente, "restaurar_sap")
    assert r["mensaje"].endswith("entraron 1 pedidos de la cola")
    await cliente.entrar("compras@rap.demo")
    p = (await cliente.pedir("GET", f"/v1/pedidos/{p['id']}")).json()
    assert (p["estado"], p["en_cola"]) == ("aprobado", False) and p["orden_sap"]
    async with sesiones()() as db:
        stmt = select(IntegracionEvento.resultado).order_by(IntegracionEvento.id)
        bitacora = (await db.scalars(stmt)).all()
    assert bitacora == ["error", "ok"]


async def test_sobre_el_limite_espera_a_credito(cliente):
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 12)])).json()  # 113,280 > 82,400
    assert (p["estado"], p["en_cola"], p["orden_sap"]) == ("en_espera_de_credito", False, None)
    credito = (await cliente.pedir("GET", "/v1/cuenta/credito")).json()
    assert credito["usado"] == 267600  # en espera todavía no compromete crédito

    await cliente.entrar("ventas@lcdc.demo")
    r = await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/estado", json={"estado": "aprobado"})
    assert r.status_code == 403
    await cliente.entrar("credito@lcdc.demo")
    p = (await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/estado", json={"estado": "aprobado"})).json()
    assert p["estado"] == "aprobado" and p["orden_sap"]
    assert [h["estado"] for h in p["historial"]] == ["en_espera_de_credito", "aprobado"]


async def test_sobre_el_limite_con_regla_bloquear(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/pedido_sobre_limite", json={"valor": "bloquear"})
    assert (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 12)])).status_code == 409


async def test_tienda_bloqueada(cliente):
    async with sesiones()() as db:
        (await db.get(Tienda, "rap")).bloqueada = True
        await db.commit()
    assert (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).status_code == 423
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["bloqueada"] is True

    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/bloqueo_por_atraso", json={"valor": "off"})
    await cliente.entrar("dueno@rap.demo")
    assert (await cliente.pedir("POST", "/v1/pedidos")).status_code == 201


async def test_despacho_y_transiciones(cliente):
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await cliente.entrar("almacen@lcdc.demo")
    url = f"/v1/bo/pedidos/{p['id']}/estado"
    for estado in ("en_preparacion", "despachado", "entregado"):
        r = await cliente.pedir("POST", url, json={"estado": estado})
        assert r.json()["estado"] == estado
    assert (await cliente.pedir("POST", url, json={"estado": "aprobado"})).status_code == 409


async def test_no_se_prepara_sin_orden_de_sap(cliente):
    await demo(cliente, "tumbar_sap")
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await cliente.entrar("almacen@lcdc.demo")
    r = await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/estado", json={"estado": "en_preparacion"})
    assert r.status_code == 409


async def test_rechazo_devuelve_la_existencia_y_sale_de_la_cola(cliente):
    await demo(cliente, "tumbar_sap")
    await cliente.entrar("dueno@rap.demo")
    antes = await stock_duarte(cliente, BATERIA)
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 3)])).json()
    await cliente.entrar("credito@lcdc.demo")
    r = await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/estado",
                            json={"estado": "rechazado", "motivo": "Prueba"})
    assert (r.json()["estado"], r.json()["en_cola"]) == ("rechazado", False)
    assert await stock_duarte(cliente, BATERIA) == antes


async def test_canal_apagado_y_carrito_vacio(cliente):
    await cliente.entrar("dueno@rap.demo")
    assert (await cliente.pedir("POST", "/v1/pedidos")).status_code == 409  # vacío
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/canal_web", json={"valor": "off"})
    assert (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)], canal="web")).status_code == 409


async def test_fuera_de_horario(cliente, monkeypatch):
    domingo = datetime(2026, 11, 22, 10, 0, tzinfo=pedidos.TZ)
    monkeypatch.setattr(pedidos, "ahora", lambda: domingo)
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    assert p["fuera_de_horario"] is True
    await cliente.entrar("ventas@lcdc.demo")
    r = await cliente.pedir("GET", "/v1/bo/pedidos", params={"fuera_de_horario": "true"})
    assert p["id"] in [x["id"] for x in r.json()] and all(x["fuera_de_horario"] for x in r.json())
    r = await cliente.pedir("GET", "/v1/bo/pedidos", params={"fuera_de_horario": "false"})
    assert p["id"] not in [x["id"] for x in r.json()]


@pytest.mark.parametrize(("hora", "fuera"), [(7, True), (8, False), (17, False), (18, True), (23, True)])
def test_horario(hora, fuera):
    martes = datetime(2026, 11, 24, hora, 30, tzinfo=pedidos.TZ)
    assert pedidos.es_fuera_de_horario(martes) is fuera


async def test_pedido_nocturno(cliente):
    r = await demo(cliente, "pedido_nocturno")
    assert r["ok"] and "por WhatsApp" in r["mensaje"]
    await cliente.entrar("ventas@lcdc.demo")
    id_ = r["mensaje"].split()[1]
    p = next(x for x in (await cliente.pedir("GET", "/v1/bo/pedidos", params={"canal": "whatsapp"})).json()
             if x["id"] == id_)
    anoche = (pedidos.ahora().date() - timedelta(days=1)).isoformat()
    assert p["fuera_de_horario"] is True and p["recibido"].startswith(f"{anoche}T23:42")
    assert p["orden_sap"] and len(p["lineas"]) == 3


async def test_consola_solo_para_ampirics(cliente):
    await cliente.entrar("dueno@rap.demo")
    r = await cliente.pedir("POST", "/v1/demo/acciones", json={"accion": "tumbar_sap"})
    assert r.status_code == 403
    antes = pedidos.ahora()
    assert (await demo(cliente, "adelantar_reloj", minutos=90))["ok"]
    assert 89 <= (pedidos.ahora() - antes).total_seconds() / 60 <= 91


async def test_reiniciar_vuelve_a_empezar(cliente):
    antes = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])
    await demo(cliente, "reiniciar_datos")
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    assert (p["id"], p["orden_sap"]) == (antes["id"], antes["orden_sap"])


async def test_sap_no_duplica_la_orden_si_se_reintenta():
    linea = {"ItemCode": BATERIA, "Quantity": 1, "UnitPrice": 8000, "WarehouseCode": "Duarte"}
    orden = {"CardCode": "rap", "NumAtCard": "P-26-1", "DocDate": "2026-11-20T10:00:00-04:00",
             "DocumentLines": [linea]}
    transporte = httpx.ASGITransport(app=sap_simulado.app)
    async with httpx.AsyncClient(transport=transporte, base_url="http://sap") as c:
        a = await c.post("/b1s/v1/Orders", json=orden)
        b = await c.post("/b1s/v1/Orders", json=orden)
    assert (a.status_code, b.status_code) == (201, 200)
    assert a.json()["DocNum"] == b.json()["DocNum"]
