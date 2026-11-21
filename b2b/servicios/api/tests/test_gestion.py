from test_pedidos import BATERIA


async def test_validar_transferencia(cliente):
    await cliente.entrar("credito@lcdc.demo")
    [p] = (await cliente.pedir("GET", "/v1/bo/pagos")).json()
    assert p["tienda"] == "Repuestos Norteños" and p["comprobante_url"] and p["facturas_detalle"]
    r = (await cliente.pedir("POST", f"/v1/bo/pagos/{p['id']}/estado", json={"estado": "aprobado"})).json()
    assert r["estado"] == "aprobado" and r["saldo_facturas"] == 0
    assert (await cliente.pedir("POST", f"/v1/bo/pagos/{p['id']}/estado",
                                json={"estado": "aprobado"})).status_code == 409
    await cliente.entrar("dueno@nortenos.demo")
    avisos = (await cliente.pedir("GET", "/v1/notificaciones")).json()
    assert avisos[0]["tipo"] == "pago_aprobado"


async def test_devoluciones_del_colt(cliente, correos):
    await cliente.entrar("almacen@lcdc.demo")
    abiertas = (await cliente.pedir("GET", "/v1/bo/devoluciones")).json()
    assert len(abiertas) == 2 and abiertas[0]["nota_preview"]["total"] > 0
    rap = next(d for d in abiertas if d["tienda"] == "Repuestos Rap")
    r = (await cliente.pedir("POST", f"/v1/bo/devoluciones/{rap['id']}/estado",
                             json={"decision": "nota_credito"})).json()
    assert r["estado"] == "nota_emitida" and r["nota_credito"] and correos
    otra = next(d for d in abiertas if d["id"] != rap["id"])
    r = (await cliente.pedir("POST", f"/v1/bo/devoluciones/{otra['id']}/estado",
                             json={"decision": "rechazar", "motivo": "Pieza instalada"})).json()
    assert r["estado"] == "rechazada"
    assert (await cliente.pedir("GET", "/v1/bo/devoluciones")).json() == []


async def test_reportes(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    r = (await cliente.pedir("GET", "/v1/bo/reportes", params={"periodo": "trimestre"})).json()
    assert r["top_productos"] and len(r["top_clientes"]) == 4
    assert any(c["cliente"] == "Repuestos y Accesorios Santiago" for c in r["clientes_inactivos"])


async def test_catalogo_de_sap(cliente):
    await cliente.entrar("ventas@lcdc.demo")
    c = (await cliente.pedir("GET", "/v1/bo/catalogo/piezas", params={"q": BATERIA})).json()
    assert c["total"] == 1
    d = (await cliente.pedir("GET", f"/v1/bo/catalogo/piezas/{BATERIA}")).json()
    assert [x["lista"] for x in d["precios"]] == ["Mayoreo 2", "Mayoreo 3", "Taller 1", "Detalle"]
    assert d["precios"][1]["precio"] == 8400 and {a["almacen"] for a in d["almacenes"]} == {"Duarte", "Santiago"}


async def test_config_de_pagos_y_compras(cliente, correos):
    await cliente.entrar("gerencia@lcdc.demo")
    c = (await cliente.pedir("GET", "/v1/bo/config/pagos")).json()
    azul = next(p for p in c["pasarelas"] if p["nombre"] == "Azul")
    assert azul["activa"] and azul["clave"] == "pasarela_azul"
    r = (await cliente.pedir("POST", "/v1/bo/demanda-no-atendida/enviar-a-compras")).json()
    assert r["ok"] and correos[-1]["para"] == ["compras@lcdc.demo"] and "Ford Ranger" in correos[-1]["texto"]
