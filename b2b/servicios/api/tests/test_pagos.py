import httpx
import pytest
from test_pedidos import BATERIA, demo, pedir

APROBADA, RECHAZADA, VERIFICAR = "4510 0000 0000 2231", "4510000000000051", "4510000000000010"


async def pendientes(cliente):
    return (await cliente.pedir("GET", "/v1/cuenta/facturas", params={"estado": "pendiente"})).json()


async def pagar_con_tarjeta(cliente, facturas, monto):
    r = await cliente.pedir("POST", "/v1/pagos", json={"metodo": "tarjeta", "monto": monto, "facturas": facturas})
    assert r.status_code == 201, r.text
    return r.json()


async def en_la_pagina(azul, pago, tarjeta, vence="08/40", cvv="123"):
    ruta = httpx.URL(pago["pagina_de_pago"]).path
    return await azul.post(ruta, data={"tarjeta": tarjeta, "vence": vence, "cvv": cvv})


async def test_generar_factura_con_pdf_y_correo(cliente, correos):
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 2)])).json()
    antes = (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["usado"]
    await demo(cliente, "generar_factura")  # primero el de anoche: factura el pedido más viejo
    r = await demo(cliente, "generar_factura")
    assert r["ok"] and p["id"] in r["mensaje"]

    await cliente.entrar("dueno@rap.demo")
    f = (await cliente.pedir("GET", "/v1/cuenta/facturas")).json()[0]
    assert (f["tipo"], f["monto"], f["saldo"], f["estado"]) == ("factura", 18880, 18880, "pendiente")
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["usado"] == antes  # del pedido a la factura
    assert (await cliente.pedir("GET", f"/v1/pedidos/{p['id']}")).json()["factura"] == f["numero"]

    correo = correos[-1]
    assert correo["para"] == ["dueno@rap.demo"] and f["numero"] in correo["asunto"]
    nombre, datos = correo["adjuntos"][0]
    assert nombre == f"{f['numero']}.pdf" and datos.startswith(b"%PDF")

    url = httpx.URL(f["pdf"])
    r = await cliente.http.get(url.path, params=dict(url.params))
    assert r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF")
    assert (await cliente.http.get(url.path, params={"firma": "x"})).status_code == 404

    assert (await demo(cliente, "generar_factura"))["ok"] is False  # ya no queda nada por facturar


async def test_nota_de_credito_por_devolucion(cliente, correos):
    await cliente.entrar("dueno@rap.demo")
    [d] = [x for x in (await cliente.pedir("GET", "/v1/devoluciones")).json() if x["estado"] == "en_revision"]
    r = await demo(cliente, "emitir_nota_credito", devolucion=d["id"])
    assert r["ok"] and d["id"] in r["mensaje"]
    await cliente.entrar("dueno@rap.demo")
    d = next(x for x in (await cliente.pedir("GET", "/v1/devoluciones")).json() if x["id"] == d["id"])
    assert d["estado"] == "nota_emitida" and d["nota_credito"].startswith("NC-")
    assert correos[-1]["asunto"].startswith("Nota de crédito")
    assert (await demo(cliente, "emitir_nota_credito", devolucion=d["id"]))["ok"] is False  # ya resuelta


async def test_nota_de_credito_sin_devolucion(cliente):
    p = (await pedir(cliente, "dueno@kyp.demo", [(BATERIA, 2)])).json()  # contado: se factura al entrar a SAP
    r = await demo(cliente, "emitir_nota_credito", tienda="kyp")
    assert r["ok"] and "9,440.00" in r["mensaje"]
    await cliente.entrar("dueno@kyp.demo")
    f = next(x for x in (await cliente.pedir("GET", "/v1/cuenta/facturas")).json() if x["numero"] == p["factura"])
    assert f["saldo"] == 18880 - 9440


async def test_pago_con_tarjeta_aprobado(cliente, azul):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[-1]
    usado = (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["usado"]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], f["saldo"])
    assert pago["id"].startswith("PG-") and pago["estado"] == "iniciado"
    assert pago["pagina_de_pago"] == f"http://localhost:4150/pagar/{pago['id']}"

    pagina = await azul.get(f"/pagar/{pago['id']}")
    assert pagina.status_code == 200 and f["numero"] in pagina.text
    r = await en_la_pagina(azul, pago, APROBADA)
    assert "Transacción aprobada" in r.text and "Autorización" in r.text

    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "aprobado"
    assert f["numero"] not in [x["numero"] for x in await pendientes(cliente)]
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["usado"] == pytest.approx(usado - f["saldo"])

    # Un segundo envío de la página no cobra ni cambia nada.
    r = await en_la_pagina(azul, pago, RECHAZADA)
    assert "Transacción aprobada" in r.text
    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "aprobado"


async def test_rechazada_y_luego_otra_tarjeta(cliente, azul):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], 1000)
    r = await en_la_pagina(azul, pago, RECHAZADA)
    assert "fondos insuficientes" in r.text and "Intentar otra tarjeta" in r.text
    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "rechazado"

    await en_la_pagina(azul, pago, APROBADA)
    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "aprobado"
    despues = next(x for x in await pendientes(cliente) if x["numero"] == f["numero"])
    assert despues["saldo"] == pytest.approx(f["saldo"] - 1000)  # abono parcial


async def test_verificacion_del_banco(cliente, azul):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], 500)
    r = await en_la_pagina(azul, pago, VERIFICAR)
    assert "Verificación del banco" in r.text
    r = await azul.post(f"/pagar/{pago['id']}/verificar", data={"accion": "confirmar", "codigo": "12"})
    assert r.status_code == 422
    r = await azul.post(f"/pagar/{pago['id']}/verificar", data={"accion": "confirmar", "codigo": "123456"})
    assert "Transacción aprobada" in r.text
    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "aprobado"


async def test_la_pagina_valida_la_tarjeta(cliente, azul):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], 500)
    r = await en_la_pagina(azul, pago, "1234", vence="13/20", cvv="1")
    assert r.status_code == 422
    assert "16 dígitos" in r.text and "MM/AA" in r.text and 'aria-invalid="true"' in r.text
    assert (await cliente.pedir("GET", f"/v1/pagos/{pago['id']}")).json()["estado"] == "iniciado"


async def test_transferencia_queda_por_validar(cliente):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    datos = {"metodo": "transferencia", "monto": f["saldo"], "facturas": [f["numero"]]}
    assert (await cliente.pedir("POST", "/v1/pagos", json=datos)).status_code == 422
    r = await cliente.pedir("POST", "/v1/pagos", json={**datos, "comprobante_url": "http://fotos/c.jpg"})
    assert (r.json()["estado"], r.json()["pagina_de_pago"]) == ("por_validar", None)
    assert next(x for x in await pendientes(cliente) if x["numero"] == f["numero"])["saldo"] == f["saldo"]


async def test_pagos_no_validos(cliente):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pagada = (await cliente.pedir("GET", "/v1/cuenta/facturas", params={"estado": "pagada"})).json()
    pagada = next(x for x in pagada if x["tipo"] == "factura")

    def pago(facturas, monto):
        return cliente.pedir("POST", "/v1/pagos", json={"metodo": "tarjeta", "monto": monto, "facturas": facturas})

    assert (await pago([f["numero"]], f["saldo"] + 1)).status_code == 422
    assert (await pago([f["numero"]], 0)).status_code == 422
    assert (await pago(["F-9999999"], 10)).status_code == 404
    assert (await pago([pagada["numero"]], 10)).status_code == 409

    await cliente.entrar("compras@rap.demo")
    assert (await pago([f["numero"]], 10)).status_code == 403
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/pasarela_azul", json={"valor": "off"})
    await cliente.entrar("dueno@rap.demo")
    assert (await pago([f["numero"]], 10)).status_code == 409


async def test_aviso_sin_firma_no_vale(cliente):
    r = await cliente.http.post("/v1/azul/aviso", json={"pago": "PG-00091", "resultado": "aprobado"},
                                headers={"X-Firma": "falsa"})
    assert r.status_code == 401


async def test_tienda_bloqueada_paga_y_se_desbloquea(cliente, azul):
    await cliente.entrar("dueno@santiago.demo")
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["bloqueada"] is True
    assert (await pedir(cliente, "dueno@santiago.demo", [(BATERIA, 1)])).status_code == 423

    vencidas = (await cliente.pedir("GET", "/v1/cuenta/facturas", params={"estado": "vencida"})).json()
    vieja = min(vencidas, key=lambda x: x["fecha"])
    pago = await pagar_con_tarjeta(cliente, [vieja["numero"]], vieja["saldo"])
    await en_la_pagina(azul, pago, APROBADA)
    assert (await cliente.pedir("GET", "/v1/cuenta/credito")).json()["bloqueada"] is False
    assert (await cliente.pedir("POST", "/v1/pedidos")).status_code == 201


async def test_tienda_sin_credito_paga_antes_del_despacho(cliente, azul, correos):
    p = (await pedir(cliente, "dueno@kyp.demo", [(BATERIA, 1)])).json()
    assert p["estado"] == "aprobado" and p["factura"]  # SAP la factura de contado al recibir la orden
    assert correos[-1]["para"] == ["dueno@kyp.demo"]

    await cliente.entrar("almacen@lcdc.demo")
    url = f"/v1/bo/pedidos/{p['id']}/estado"
    assert (await cliente.pedir("POST", url, json={"estado": "en_preparacion"})).status_code == 200
    r = await cliente.pedir("POST", url, json={"estado": "despachado"})
    assert r.status_code == 409 and "pago" in r.json()["detail"]

    await cliente.entrar("dueno@kyp.demo")
    pago = await pagar_con_tarjeta(cliente, [p["factura"]], p["total"])
    await en_la_pagina(azul, pago, APROBADA)
    await cliente.entrar("almacen@lcdc.demo")
    assert (await cliente.pedir("POST", url, json={"estado": "despachado"})).json()["estado"] == "despachado"
