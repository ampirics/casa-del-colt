from test_pedidos import BATERIA, demo, pedir

from lcdc_api import adaptadores


async def test_selector_de_cuentas_entra_sin_clave(cliente):
    cuentas = (await cliente.pedir("GET", "/v1/demo/cuentas")).json()
    rap = next(c for c in cuentas if c["usuario"] == "dueno@rap.demo")
    assert rap["tienda"] == "Repuestos Rap" and rap["descripcion"]
    r = await cliente.pedir("POST", "/v1/demo/sesion", json={"usuario": "dueno@rap.demo"})
    cliente.token = r.json()["token"]
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).status_code == 200
    assert (await cliente.pedir("POST", "/v1/demo/sesion", json={"usuario": "x@y.z"})).status_code == 404


async def test_consola_apagada(cliente, monkeypatch):
    from lcdc_api.config import get_settings

    monkeypatch.setattr(get_settings(), "CONSOLA_DEMO", False)
    assert (await cliente.pedir("GET", "/v1/demo/cuentas")).status_code == 404


async def test_estado_y_eventos_en_vivo(cliente):
    await cliente.entrar("admin@ampirics.demo")
    e = (await cliente.pedir("GET", "/v1/demo/estado")).json()
    assert e["sap"]["estado"] == "en_linea" and e["cola"] == 0 and not e["cola_pausada"]

    ultimo = max([x["id"] for x in (await cliente.pedir("GET", "/v1/demo/eventos")).json()] or [0])
    await demo(cliente, "tumbar_sap")
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await cliente.entrar("admin@ampirics.demo")
    nuevos = (await cliente.pedir("GET", "/v1/demo/eventos", params={"desde": ultimo})).json()
    textos = [x["texto"] for x in nuevos]
    assert any(p["id"] in t and "envió" in t for t in textos)
    assert any(p["id"] in t and "no entró a SAP" in t for t in textos)
    solo_sap = (await cliente.pedir("GET", "/v1/demo/eventos", params={"tipo": "sap", "desde": ultimo})).json()
    assert solo_sap and all(x["tipo"] == "sap" for x in solo_sap)

    e = (await cliente.pedir("GET", "/v1/demo/estado")).json()
    assert e["sap"]["estado"] == "caido" and e["cola"] == 1
    cola = (await cliente.pedir("GET", "/v1/demo/cola")).json()
    assert cola["items"][0]["pedido"] == p["id"] and cola["items"][0]["intentos"] == 1


async def test_pausar_la_cola(cliente):
    await demo(cliente, "pausar_cola")
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    assert p["en_cola"] and p["sap_estado"] == "En cola"
    r = await demo(cliente, "reanudar_cola")
    assert "entraron 1" in r["mensaje"]


async def test_visor_de_la_base(cliente):
    await cliente.entrar("admin@ampirics.demo")
    tablas = {t["nombre"]: t["filas"] for t in (await cliente.pedir("GET", "/v1/demo/bd/tablas")).json()}
    assert tablas["tiendas"] == 6 and "usuarios" not in tablas
    r = (await cliente.pedir("GET", "/v1/demo/bd/tablas/reglas", params={"limite": 3})).json()
    assert r["columnas"] == ["clave", "valor", "dias"] and len(r["filas"]) == 3
    assert (await cliente.pedir("GET", "/v1/demo/bd/tablas/usuarios")).status_code == 404


async def test_correos_de_la_bandeja(cliente, monkeypatch):
    async def bandeja(limite=50):
        return [{"ID": "a1", "From": {"Address": "facturacion@lcdc.demo"}, "To": [{"Address": "dueno@rap.demo"}],
                 "Subject": "Factura F-1", "Snippet": "Hola", "Created": "2026-11-20T10:00:00Z", "Attachments": 1},
                {"ID": "b2", "From": {"Address": "facturacion@lcdc.demo"}, "To": [{"Address": "dueno@kyp.demo"}],
                 "Subject": "Factura F-2", "Snippet": "Hola", "Created": "2026-11-20T10:00:00Z", "Attachments": 1}]

    monkeypatch.setattr(adaptadores, "correos_enviados", bandeja)
    await cliente.entrar("admin@ampirics.demo")
    r = (await cliente.pedir("GET", "/v1/demo/correos", params={"tienda": "rap"})).json()
    assert [c["asunto"] for c in r] == ["Factura F-1"]


async def test_entorno(cliente):
    await cliente.entrar("admin@ampirics.demo")
    e = (await cliente.pedir("GET", "/v1/demo/entorno")).json()
    assert {s["clave"] for s in e["colt"]} == {"sap", "sql", "puente"}
    assert next(s for s in e["ampirics"] if s["clave"] == "api")["estado"] == "ok"


async def test_backoffice_de_pedidos(cliente):
    await cliente.entrar("credito@lcdc.demo")
    c = (await cliente.pedir("GET", "/v1/bo/contadores")).json()
    assert c["por_aprobar"] == 1 and c["devoluciones"] == 2

    [a] = (await cliente.pedir("GET", "/v1/bo/aprobaciones")).json()
    assert a["tienda"] == "Repuestos Norteños" and a["uso_pct"] > 100 and a["vendedor"] == "Ana Taváres"

    d = (await cliente.pedir("GET", f"/v1/bo/pedidos/{a['pedido']}")).json()
    assert d["cliente"]["codigo_sap"] == "C-00422" and d["credito"]["exceso"] > 0
    assert d["sap_estado"].startswith("Borrador") and set(d["existencia_duarte"]) == {x["pieza"]["codigo"]
                                                                                     for x in d["lineas"]}
    r = await cliente.pedir("GET", "/v1/bo/pedidos", params={"tienda": "rap", "por_pagina": 2})
    assert len(r.json()) == 2 and int(r.headers["x-total"]) > 2
    assert (await cliente.pedir("GET", "/v1/bo/sap/estado")).json()["estado"] == "en_linea"


async def test_bitacora_y_reintento(cliente):
    await demo(cliente, "tumbar_sap")
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await cliente.entrar("ventas@lcdc.demo")
    r = (await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/reintentar-sap")).json()
    assert r["ok"] is False
    await demo(cliente, "restaurar_sap")
    await cliente.entrar("ventas@lcdc.demo")
    b = (await cliente.pedir("GET", "/v1/bo/sap/bitacora", params={"pedido": p["id"]})).json()
    assert [x["resultado"] for x in b["items"]] == ["ok", "error", "error"] and b["items"][0]["documento"]
    assert (await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/reintentar-sap")).status_code == 409
