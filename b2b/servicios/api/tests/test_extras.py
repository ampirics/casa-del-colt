from datetime import datetime

import httpx
from sqlalchemy import select
from test_pagos import APROBADA, en_la_pagina, pagar_con_tarjeta, pendientes
from test_pedidos import BATERIA, demo

from lcdc_api import pagos, pedidos, sap_simulado
from lcdc_api.db import sesiones
from lcdc_api.modelos import SapPago


async def test_aprobar_en_parte(cliente):
    await cliente.entrar("credito@lcdc.demo")
    [a] = (await cliente.pedir("GET", "/v1/bo/aprobaciones")).json()
    d = (await cliente.pedir("GET", f"/v1/bo/pedidos/{a['pedido']}")).json()
    primera, *resto = d["lineas"]
    lineas = [{"codigo": primera["pieza"]["codigo"], "cantidad": 2}] + [
        {"codigo": x["pieza"]["codigo"], "cantidad": 0} for x in resto]
    url = f"/v1/bo/pedidos/{a['pedido']}/estado"
    malas = [{"codigo": primera["pieza"]["codigo"], "cantidad": 999}]
    assert (await cliente.pedir("POST", url, json={"estado": "aprobado", "lineas": malas})).status_code == 422
    p = (await cliente.pedir("POST", url, json={"estado": "aprobado", "lineas": lineas})).json()
    assert p["estado"] == "aprobado" and len(p["lineas"]) == 1 and p["lineas"][0]["cantidad"] == 2
    assert p["total"] < d["total"]


async def test_guardar_para_despues(cliente):
    await cliente.entrar("compras@rap.demo")
    await cliente.pedir("PUT", f"/v1/carrito/lineas/{BATERIA}", json={"cantidad": 3})
    c = (await cliente.pedir("POST", f"/v1/carrito/lineas/{BATERIA}/guardar")).json()
    assert c["lineas"] == []
    [g] = (await cliente.pedir("GET", "/v1/carrito/guardados")).json()
    assert (g["pieza"]["codigo"], g["cantidad"]) == (BATERIA, 3)
    c = (await cliente.pedir("POST", f"/v1/carrito/guardados/{BATERIA}/mover")).json()
    assert c["lineas"][0]["cantidad"] == 3
    assert (await cliente.pedir("GET", "/v1/carrito/guardados")).json() == []


async def test_el_dueno_da_acceso_a_un_comprador(cliente):
    await cliente.entrar("dueno@rap.demo")
    r = await cliente.pedir("POST", "/v1/tienda/usuarios", json={"nombre": "Pedro Peña", "telefono": "809-555-0177"})
    assert r.status_code == 201 and r.json()["rol"] == "tienda-comprador"
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "8095550177", "clave": "Pista2026"})
    assert r.json()["tienda"]["id"] == "rap"
    await cliente.entrar("dueno@rap.demo")
    await cliente.pedir("PATCH", f"/v1/tienda/usuarios/{r.json()['usuario']}", json={"activo": False})
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "8095550177", "clave": "Pista2026"})
    assert r.status_code == 401
    await cliente.entrar("compras@rap.demo")
    nuevo = {"nombre": "X", "telefono": "8095550178"}
    assert (await cliente.pedir("POST", "/v1/tienda/usuarios", json=nuevo)).status_code == 403


async def test_olvide_mi_clave(cliente, correos):
    r = (await cliente.pedir("POST", "/v1/sesion/recuperar", json={"usuario": "nadie@x.y"})).json()
    assert r["codigo_demo"] is None and "Si el usuario existe" in r["mensaje"]
    r = (await cliente.pedir("POST", "/v1/sesion/recuperar", json={"usuario": "ventas@lcdc.demo"})).json()
    assert len(r["codigo_demo"]) == 6 and correos[-1]["para"] == ["ventas@lcdc.demo"]
    datos = {"usuario": "ventas@lcdc.demo", "codigo": "000000" if r["codigo_demo"] != "000000" else "111111",
             "clave": "nueva-clave-1"}
    assert (await cliente.pedir("POST", "/v1/sesion/restablecer", json=datos)).status_code == 400
    datos["codigo"] = r["codigo_demo"]
    s = (await cliente.pedir("POST", "/v1/sesion/restablecer", json=datos)).json()
    assert s["usuario"] == "ventas@lcdc.demo"
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "ventas@lcdc.demo", "clave": "nueva-clave-1"})
    assert r.status_code == 200
    cliente.token = r.json()["token"]
    r = await cliente.pedir("POST", "/v1/sesion/clave", json={"actual": "mala", "nueva": "otra-clave-2"})
    assert r.status_code == 400


async def test_tarjeta_guardada_y_pago_en_sap(cliente, azul):
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], 1000)
    ruta = httpx.URL(pago["pagina_de_pago"]).path
    await azul.post(ruta, data={"tarjeta": APROBADA, "vence": "08/40", "cvv": "123", "guardar": "si"})
    [t] = (await cliente.pedir("GET", "/v1/pagos/tarjetas")).json()
    assert (t["marca"], t["ultimos4"]) == ("Visa", "2231")
    async with sesiones()() as db:
        assert await db.scalar(select(SapPago).where(SapPago.referencia == pago["id"]))

    otro = await pagar_con_tarjeta(cliente, [f["numero"]], 500)
    pagina = await azul.get(httpx.URL(otro["pagina_de_pago"]).path)
    assert "•••• 2231" in pagina.text
    r = await azul.post(httpx.URL(otro["pagina_de_pago"]).path, data={"guardada": t["id"], "cvv": "123"})
    assert "Transacción aprobada" in r.text
    assert (await cliente.pedir("DELETE", f"/v1/pagos/tarjetas/{t['id']}")).status_code == 204
    assert (await cliente.pedir("GET", "/v1/pagos/tarjetas")).json() == []


async def test_pago_espera_a_sap(cliente, azul):
    await demo(cliente, "tumbar_sap")
    await cliente.entrar("dueno@rap.demo")
    f = (await pendientes(cliente))[0]
    pago = await pagar_con_tarjeta(cliente, [f["numero"]], 800)
    await en_la_pagina(azul, pago, APROBADA)
    await demo(cliente, "restaurar_sap")
    assert await pagos.enviar_pendientes() == 1
    async with sesiones()() as db:
        assert await db.scalar(select(SapPago).where(SapPago.referencia == pago["id"]))


async def test_horario_configurable(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    assert (await cliente.pedir("GET", "/v1/bo/config/horario")).json() == {"dias": [0, 1, 2, 3, 4, 5], "abre": 8,
                                                                         "cierra": 18}
    malo = {"dias": [0], "abre": 18, "cierra": 8}
    assert (await cliente.pedir("PUT", "/v1/bo/config/horario", json=malo)).status_code == 422
    await cliente.pedir("PUT", "/v1/bo/config/horario", json={"dias": [0, 1, 2, 3, 4, 5, 6], "abre": 7, "cierra": 22})
    domingo = datetime(2026, 11, 22, 21, 0, tzinfo=pedidos.TZ)
    assert pedidos.es_fuera_de_horario(domingo) is False
    assert pedidos.es_fuera_de_horario(domingo.replace(hour=22)) is True


async def test_exportar_a_excel(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    for ruta, columna in (("/v1/bo/pedidos", "Pedido"), ("/v1/bo/clientes", "Código"),
                          ("/v1/bo/demanda-no-atendida", "Pieza"), ("/v1/bo/sap/bitacora", "Hora"),
                          ("/v1/bo/reportes", "Código")):
        r = await cliente.pedir("GET", ruta, params={"formato": "csv"})
        assert r.headers["content-type"].startswith("text/csv")
        texto = r.content.decode("utf-8-sig")
        assert texto.split(";")[0] == columna and texto.endswith("\r\n")  # la bitácora sembrada viene vacía


async def test_ventas_de_calle_y_comisiones():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=sap_simulado.app), base_url="http://sap") as c:
        r = await c.get("/vendedores")
        assert "Ventas de calle: las de" in r.text and "—" not in r.text.split("<tbody>")[1].split("</tbody>")[0]
        r = await c.get("/vendedores.csv")
        assert r.content.decode("utf-8-sig").startswith("Código;Vendedor;Ruta;Ventas B2B;Ventas calle")
