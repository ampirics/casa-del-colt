import httpx
import pytest
from test_pedidos import BATERIA, demo, pedir


async def registrar(cliente, rnc="1-02-33456-1", correo="compras@cibao.demo"):
    r = await cliente.pedir("POST", "/v1/registro", json={"rnc": rnc, "nombre": "Ana Cruz", "telefono": "809-555-0199",
                                                         "correo": correo, "canal": "app"})
    assert r.status_code == 201, r.text
    return r.json()


async def test_registro_completo(cliente):
    r = await cliente.pedir("POST", "/v1/registro/rnc", json={"rnc": "102334561"})
    assert r.json()["razon_social"] == "Auto Repuestos El Cibao" and r.json()["ya_tiene_acceso"] is False
    assert (await cliente.pedir("POST", "/v1/registro/rnc", json={"rnc": "999999999"})).status_code == 404

    s = await registrar(cliente)
    assert s["codigo_enviado_a"] == "809-•••-0199" and len(s["codigo_demo"]) == 6
    url = f"/v1/registro/{s['solicitud']}"
    malo = "000000" if s["codigo_demo"] != "000000" else "111111"
    assert (await cliente.pedir("POST", f"{url}/verificar", json={"codigo": malo})).status_code == 400
    assert (await cliente.pedir("POST", f"{url}/reenviar")).status_code == 429  # todavía no pasó el minuto
    e = (await cliente.pedir("POST", f"{url}/verificar", json={"codigo": s["codigo_demo"]})).json()
    assert e["estado"] == "en_revision" and e["vendedor"]["nombre"] == "José Peralta"

    await cliente.entrar("ventas@lcdc.demo")
    [sol] = (await cliente.pedir("GET", "/v1/bo/solicitudes")).json()
    assert sol["razon_social"] == "Auto Repuestos El Cibao" and sol["usuario_nuevo"] == "compras@cibao.demo"
    assert (await cliente.pedir("GET", "/v1/bo/contadores")).json()["solicitudes"] == 1
    r = await cliente.pedir("POST", f"/v1/bo/solicitudes/{sol['id']}/estado",
                            json={"estado": "aprobada", "lista_precios": "Taller 1"})
    assert r.json()["estado"] == "aprobada"
    e = (await cliente.pedir("GET", url)).json()
    assert e["estado"] == "aprobada" and e["historial"][-1]["fecha"]

    await cliente.entrar("compras@cibao.demo")  # dueño de su tienda, con la clave de la demo
    assert (await cliente.pedir("GET", "/v1/tienda")).json()["lista_precios"] == "Taller 1"


async def test_alta_automatica(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/alta_de_clientes", json={"valor": "automatica"})
    cliente.token = None
    s = await registrar(cliente, rnc="130112238", correo="dueno@este.demo")
    e = (await cliente.pedir("POST", f"/v1/registro/{s['solicitud']}/verificar",
                             json={"codigo": s["codigo_demo"]})).json()
    assert e["estado"] == "aprobada"


async def test_login_con_whatsapp(cliente):
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "809-555-0142", "clave": "Pista2026"})
    assert r.json()["usuario"] == "dueno@rap.demo"


async def test_lista_de_precios_por_tienda(cliente):
    await cliente.entrar("dueno@santiago.demo")  # Mayoreo 3: 5 % sobre el catálogo
    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"q": BATERIA})
    assert r.json()["piezas"][0]["precio"] == 8400
    await cliente.entrar("dueno@rap.demo")  # Mayoreo 2: el precio del catálogo
    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"q": BATERIA})
    assert r.json()["piezas"][0]["precio"] == 8000
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/listas_de_precios", json={"valor": "una_para_todos"})
    await cliente.entrar("dueno@santiago.demo")
    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"q": BATERIA})
    assert r.json()["piezas"][0]["precio"] == 8000


async def test_clientes_y_ficha(cliente):
    await cliente.entrar("credito@lcdc.demo")
    c = (await cliente.pedir("GET", "/v1/bo/clientes")).json()
    assert (c["total"], c["piloto"]) == (6, 4)
    estados = {x["id"]: x["estado"] for x in c["items"]}
    assert estados["santiago"] == "bloqueado" and estados["cibao"] == "sin_acceso" and estados["rap"] == "activo"
    f = (await cliente.pedir("GET", "/v1/bo/clientes/santiago")).json()
    assert f["credito"]["bloqueada"] and any(x["alerta"] for x in f["facturas_abiertas"])
    assert f["usuarios"][0]["usuario"] == "dueno@santiago.demo" and len(f["ultimos_pedidos"]) == 3

    f = (await cliente.pedir("PATCH", "/v1/bo/clientes/rap", json={"limite": 500000, "vendedor": "6"})).json()
    assert f["credito"]["limite"] == 500000 and f["vendedor"]["nombre"] == "Ana Taváres"
    assert (await cliente.pedir("PATCH", "/v1/bo/clientes/rap", json={"vendedor": "99"})).status_code == 422
    await cliente.entrar("ventas@lcdc.demo")
    assert (await cliente.pedir("PATCH", "/v1/bo/clientes/rap", json={"limite": 1})).status_code == 403


async def test_usuarios(cliente):
    await cliente.entrar("gerencia@lcdc.demo")
    u = (await cliente.pedir("GET", "/v1/bo/usuarios")).json()
    assert next(r for r in u["roles"] if r["rol"] == "tienda-dueno")["usuarios"] == 4
    r = await cliente.pedir("POST", "/v1/bo/usuarios", json={"usuario": "nuevo@lcdc.demo", "nombre": "Nuevo",
                                                            "rol": "lcdc-almacen"})
    assert r.status_code == 201
    await cliente.pedir("PATCH", "/v1/bo/usuarios/nuevo@lcdc.demo", json={"activo": False})
    r = await cliente.pedir("POST", "/v1/sesion", json={"usuario": "nuevo@lcdc.demo", "clave": "Pista2026"})
    assert r.status_code == 401


async def test_inicio(cliente):
    await cliente.entrar("dueno@rap.demo")
    i = (await cliente.pedir("GET", "/v1/inicio")).json()
    assert i["tienda"]["codigo_cliente"] == "C-00418" and i["credito"]["usado"] == 267600
    assert i["ultimo_pedido"]["estado"] == "en_preparacion" and i["comprar_de_nuevo"] and i["frecuentes"]
    assert i["notificaciones_sin_leer"] == 1
    await cliente.entrar("compras@rap.demo")
    assert "credito" not in (await cliente.pedir("GET", "/v1/inicio")).json()


async def test_repetir_y_carrito_en_bloque(cliente):
    await cliente.entrar("dueno@rap.demo")
    ultimo = (await cliente.pedir("GET", "/v1/pedidos")).json()[0]
    c = (await cliente.pedir("POST", f"/v1/pedidos/{ultimo['id']}/repetir")).json()
    assert len(c["lineas"]) == len(ultimo["lineas"])
    c = (await cliente.pedir("POST", "/v1/carrito/lineas", json={"lineas": [{"codigo": BATERIA, "cantidad": 2},
                                                                           {"codigo": BATERIA, "cantidad": 1}]})).json()
    assert next(x for x in c["lineas"] if x["pieza"]["codigo"] == BATERIA)["cantidad"] == 3
    r = await cliente.pedir("POST", "/v1/carrito/lineas", json={"lineas": [{"codigo": "NADA", "cantidad": 1}]})
    assert r.status_code == 404


async def test_opciones_y_pago_de_contado(cliente):
    await cliente.entrar("dueno@rap.demo")
    await cliente.pedir("PUT", f"/v1/carrito/lineas/{BATERIA}", json={"cantidad": 20})  # pasa del disponible
    o = (await cliente.pedir("GET", "/v1/pedidos/opciones")).json()
    credito = next(x for x in o["formas_pago"] if x["id"] == "credito")
    assert credito["requiere_aprobacion"] and {x["id"] for x in o["entregas"]} == {"ruta", "retiro"}
    p = (await cliente.pedir("POST", "/v1/pedidos", json={"forma_pago": "contado", "entrega": "retiro",
                                                          "orden_compra": "OC-77"})).json()
    assert (p["estado"], p["forma_pago"], p["orden_compra"]) == ("aprobado", "contado", "OC-77") and p["factura"]


async def test_todo_el_stock_espera_a_gerencia(cliente):
    await cliente.entrar("dueno@rap.demo")
    pocas = (await cliente.pedir("GET", "/v1/catalogo/piezas", params={"existencia": "pocas"})).json()["piezas"][0]
    d = (await cliente.pedir("GET", f"/v1/catalogo/piezas/{pocas['codigo']}")).json()
    todo = sum(a["cantidad"] for a in d["almacenes"])
    p = (await pedir(cliente, "dueno@rap.demo", [(pocas["codigo"], todo)])).json()
    assert p["sap_estado"] == "Borrador · se lleva todo el stock" and not p["orden_sap"]
    await cliente.entrar("credito@lcdc.demo")
    url = f"/v1/bo/pedidos/{p['id']}/estado"
    assert (await cliente.pedir("POST", url, json={"estado": "aprobado"})).status_code == 403  # solo gerencia
    await cliente.entrar("gerencia@lcdc.demo")
    assert (await cliente.pedir("POST", url, json={"estado": "aprobado"})).json()["orden_sap"]


async def test_notificaciones(cliente):
    p = (await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])).json()
    await cliente.entrar("almacen@lcdc.demo")
    for estado in ("en_preparacion", "despachado"):
        await cliente.pedir("POST", f"/v1/bo/pedidos/{p['id']}/estado", json={"estado": estado})
    await cliente.entrar("compras@rap.demo")
    avisos = (await cliente.pedir("GET", "/v1/notificaciones")).json()
    assert avisos[0]["tipo"] == "pedido_despachado" and avisos[0]["ref"] == {"tipo": "pedido", "id": p["id"]}
    r = (await cliente.pedir("POST", "/v1/notificaciones/leidas", json={})).json()
    assert r["sin_leer"] == 0


async def test_archivos(cliente):
    await cliente.entrar("dueno@rap.demo")
    r = await cliente.pedir("POST", "/v1/archivos", files={"archivo": ("c.png", b"\x89PNG demo", "image/png")})
    assert r.status_code == 201
    url = httpx.URL(r.json()["url"])
    assert (await cliente.http.get(url.path)).content == b"\x89PNG demo"
    r = await cliente.pedir("POST", "/v1/archivos", files={"archivo": ("x.exe", b"MZ", "application/x-msdownload")})
    assert r.status_code == 415


async def test_factura_estado_de_cuenta_y_pagos(cliente, correos):
    await cliente.entrar("dueno@rap.demo")
    con_pedido = next(f for f in (await cliente.pedir("GET", "/v1/cuenta/facturas")).json()
                      if f["tipo"] == "factura" and f["estado"] == "pagada")
    d = (await cliente.pedir("GET", f"/v1/cuenta/facturas/{con_pedido['numero']}")).json()
    assert d["pedido"] and d["lineas"] and all(x["devolvible"] <= x["cantidad"] for x in d["lineas"])

    e = (await cliente.pedir("GET", "/v1/cuenta/movimientos")).json()
    assert e["saldo_actual"] == 267600 and e["pdf"].startswith("http://localhost:4100/v1/estados/rap/")
    url = httpx.URL(e["pdf"])
    assert (await cliente.http.get(url.path, params=dict(url.params))).content.startswith(b"%PDF")

    assert len((await cliente.pedir("GET", "/v1/pagos")).json()) == 3
    assert (await cliente.pedir("GET", "/v1/pagos/datos-transferencia")).json()["titular"]
    r = await demo(cliente, "enviar_estado_de_cuenta")
    assert r["ok"] and correos[-1]["asunto"].startswith("Estado de cuenta")


async def test_avisar_al_vendedor(cliente):
    await cliente.entrar("compras@rap.demo")
    r = (await cliente.pedir("POST", "/v1/catalogo/demanda", json={"q": "radiador Kia Rio"})).json()
    assert "Luis Almonte" in r["mensaje"]


@pytest.mark.parametrize("ruta", ["/v1/inicio", "/v1/notificaciones", "/v1/tienda"])
async def test_lo_de_la_tienda_no_es_para_el_colt(cliente, ruta):
    await cliente.entrar("ventas@lcdc.demo")
    assert (await cliente.pedir("GET", ruta)).status_code == 403
