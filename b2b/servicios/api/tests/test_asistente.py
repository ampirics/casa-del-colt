from test_pedidos import BATERIA, pedir


async def preguntar(cliente, usuario, id_):
    await cliente.entrar(usuario)
    r = await cliente.pedir("POST", f"/v1/asistente/preguntas/{id_}")
    assert r.status_code == 200, r.text
    return r.json()


async def test_preguntas_segun_el_rol(cliente):
    await cliente.entrar("dueno@rap.demo")
    tienda = [p["id"] for p in (await cliente.pedir("GET", "/v1/asistente/preguntas")).json()]
    await cliente.entrar("gerencia@lcdc.demo")
    colt = [p["id"] for p in (await cliente.pedir("GET", "/v1/asistente/preguntas")).json()]
    assert "que-me-falta" in tienda and "que-pidieron-anoche" in colt and not set(tienda) & set(colt)
    assert (await cliente.pedir("POST", "/v1/asistente/preguntas/que-me-falta")).status_code == 404


async def test_que_me_falta_sale_de_sus_pedidos(cliente):
    r = await preguntar(cliente, "dueno@santiago.demo", "que-me-falta")  # no compra desde el mes pasado
    assert r["accion"] == "agregar_todo_al_carrito" and len(r["piezas"]) >= 3
    assert all(p["cantidad_sugerida"] and p["frecuencia"].startswith("cada ") for p in r["piezas"])


async def test_donde_va_y_cuanto_debo(cliente):
    r = await preguntar(cliente, "dueno@rap.demo", "donde-va-mi-pedido")
    assert "en preparación" in r["texto"] and r["accion"].startswith("ver_pedido:")
    r = await preguntar(cliente, "dueno@santiago.demo", "cuanto-debo")
    assert "RD$ 388,900.00" in r["texto"] and r["accion"] == "pagar"


async def test_banda_de_freno_lancer(cliente):
    r = await preguntar(cliente, "compras@rap.demo", "banda-de-freno-lancer-2005")
    assert r["piezas"] and "Lancer 2005" in r["texto"]


async def test_preguntas_del_colt(cliente):
    r = await preguntar(cliente, "gerencia@lcdc.demo", "que-pidieron-anoche")
    assert "Ford Ranger" in r["texto"]
    r = await preguntar(cliente, "ventas@lcdc.demo", "clientes-que-dejaron")
    assert "Repuestos y Accesorios Santiago" in r["texto"]
    r = await preguntar(cliente, "gerencia@lcdc.demo", "piezas-por-agotarse")
    assert r["texto"]


async def test_dashboard_y_demanda(cliente):
    await pedir(cliente, "dueno@rap.demo", [(BATERIA, 1)])
    await cliente.entrar("gerencia@lcdc.demo")
    d = (await cliente.pedir("GET", "/v1/bo/dashboard")).json()
    assert d["pedidos"] >= 1 and d["en_espera_de_credito"] == 1 and d["devoluciones_abiertas"] == 2
    assert d["tiendas_piloto"] == 4 and sum(d["por_canal"].values()) == d["pedidos"]
    filas = (await cliente.pedir("GET", "/v1/bo/demanda-no-atendida")).json()
    ford = next(f for f in filas if f["descripcion"].startswith("Bomba de agua Ford"))
    assert (ford["veces"], ford["tiendas"], ford["en_catalogo"]) == (7, 3, False)


async def test_busqueda_sin_resultado_cuenta_como_demanda(cliente):
    await cliente.entrar("compras@rap.demo")
    r = await cliente.pedir("GET", "/v1/catalogo/piezas", params={"q": "radiador toyota corolla"})
    assert r.json()["total"] == 0
    await cliente.entrar("gerencia@lcdc.demo")
    filas = (await cliente.pedir("GET", "/v1/bo/demanda-no-atendida", params={"periodo": "hoy"})).json()
    assert any(f["descripcion"] == "radiador toyota corolla" for f in filas)


async def test_devoluciones(cliente):
    await cliente.entrar("dueno@nortenos.demo")
    previas = (await cliente.pedir("GET", "/v1/devoluciones")).json()
    factura = previas[0]["factura"]
    datos = {"factura": factura, "codigo": "NO-EXISTE", "cantidad": 1, "motivo": "Prueba"}
    assert (await cliente.pedir("POST", "/v1/devoluciones", json=datos)).status_code == 422
    datos["codigo"] = previas[0]["codigo"]
    datos["cantidad"] = 999
    assert (await cliente.pedir("POST", "/v1/devoluciones", json=datos)).status_code == 422
    datos["cantidad"] = 1
    r = await cliente.pedir("POST", "/v1/devoluciones", json=datos)
    assert r.status_code == 201 and r.json()["estado"] == "recibida"
    await cliente.entrar("dueno@rap.demo")
    assert (await cliente.pedir("POST", "/v1/devoluciones", json=datos)).status_code == 404  # factura ajena
