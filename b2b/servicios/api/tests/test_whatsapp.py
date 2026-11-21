import re

RAP = "8095550142"


async def wa(cliente, telefono, texto=None, boton=None):
    datos = {"telefono": telefono, "texto": texto, "boton": boton}
    r = await cliente.pedir("POST", "/v1/whatsapp/mensajes", json=datos)
    assert r.status_code == 200, r.text
    return r.json()["respuestas"]


def botones(respuestas):
    return [b["id"] for r in respuestas for b in r.get("botones", [])]


def opciones(respuestas):
    return [o["id"] for r in respuestas if r.get("lista") for o in r["lista"]["opciones"]]


async def test_numero_desconocido_se_registra(cliente):
    tel = "809-555-0199"
    r = await wa(cliente, tel, "Buenas")
    assert "Escribe el RNC" in r[0]["texto"]
    r = await wa(cliente, tel, "1-02-33456-1")
    assert "Auto Repuestos El Cibao" in r[0]["texto"] and botones(r) == ["si", "no"]
    r = await wa(cliente, tel, boton="si")
    codigo = re.search(r"demo: (\d{6})", r[0]["texto"]).group(1)
    r = await wa(cliente, tel, codigo)
    assert "pendiente de alta" in r[0]["texto"]
    r = await wa(cliente, tel, "hola")
    assert "sigue en revisión" in r[0]["texto"]


async def test_pedir_por_codigo(cliente):
    r = await wa(cliente, RAP, "hola")
    assert "Ramón" in r[0]["texto"] and "codigo" in opciones(r)
    await wa(cliente, RAP, boton="codigo")
    r = await wa(cliente, RAP, "LC101689 x4")
    assert "4 unidades" in r[0]["texto"] and "agregar:LC101689:4" in botones(r)
    r = await wa(cliente, RAP, boton="agregar:LC101689:4")
    assert r[0]["texto"].startswith("Agregado. Tu pedido tiene 1 línea")
    r = await wa(cliente, RAP, boton="resumen")
    assert "Total RD$ 37,760.00" in r[0]["texto"] and "te quedan" in r[1]["texto"] and "confirmar" in botones(r)
    r = await wa(cliente, RAP, boton="confirmar")
    assert r[0]["texto"].startswith("Pedido confirmado") and r[0]["tarjeta"]["datos"]["estado"] == "aprobado"
    r = await wa(cliente, RAP, boton="estado_pedido")
    assert "✔ Recibido" in r[0]["texto"] and "Orden SAP" in r[0]["texto"]

    await cliente.entrar("ventas@lcdc.demo")
    p = (await cliente.pedir("GET", "/v1/bo/pedidos", params={"canal": "whatsapp", "tienda": "rap"})).json()[0]
    assert p["total"] == 37760  # el más reciente


async def test_buscar_por_vehiculo(cliente):
    r = await wa(cliente, RAP, boton="vehiculo")
    assert "marca:Mitsubishi" in botones(r)
    r = await wa(cliente, RAP, boton="marca:Mitsubishi")
    assert "modelo:Mitsubishi|Lancer" in opciones(r)
    r = await wa(cliente, RAP, boton="modelo:Mitsubishi|Lancer")
    assert "anio:Mitsubishi|Lancer|2005" in opciones(r)
    r = await wa(cliente, RAP, boton="anio:Mitsubishi|Lancer|2005")
    frenos = next(o for o in r[0]["lista"]["opciones"] if o["id"].endswith("|frenos"))
    assert "desde RD$" in frenos["detalle"]
    r = await wa(cliente, RAP, boton=frenos["id"])
    assert any(b.startswith("agregar:") for b in botones(r))


async def test_cuenta_vendedor_y_bloqueo(cliente):
    r = await wa(cliente, RAP, boton="estado_cuenta")
    assert "Disponible: RD$ 82,400.00" in r[0]["texto"] and r[0]["enlace"]["url"].endswith("/cuenta")
    r = await wa(cliente, RAP, boton="vendedor")
    assert "Luis Almonte" in r[0]["texto"] and r[0]["enlace"]["url"].startswith("https://wa.me/")
    santiago = "8295550110"
    await wa(cliente, santiago, boton="agregar:LC101689:1")
    r = await wa(cliente, santiago, boton="confirmar")
    assert "No pudimos enviar el pedido" in r[0]["texto"]


async def test_conversacion_y_canal_apagado(cliente):
    await wa(cliente, RAP, "hola")
    historia = (await cliente.pedir("GET", f"/v1/whatsapp/conversaciones/{RAP}")).json()
    assert [m["de"] for m in historia] == ["cliente", "bot"] and historia[1]["lista"]
    await cliente.entrar("gerencia@lcdc.demo")
    await cliente.pedir("PUT", "/v1/bo/reglas/canal_whatsapp", json={"valor": "off"})
    r = await wa(cliente, RAP, "hola")
    assert "no tomamos pedidos por WhatsApp" in r[0]["texto"]
