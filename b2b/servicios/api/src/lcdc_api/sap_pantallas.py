"""Pantallas del SAP simulado (SIM-SAP-01 a 08), en el puerto 4140. Imitan SAP Business One 9.3 sin su marca.

Leen los datos maestros (socios, artículos, vendedores) de las mismas tablas que la plataforma, que en esta historia
vienen de SAP. Desde aquí se puede facturar una orden, mandar la factura por correo y autorizar borradores.
"""

from datetime import timedelta
from decimal import Decimal
from html import escape
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Cookie, Form, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy import func, select

from lcdc_api import facturacion, pedidos, reloj
from lcdc_api.auth import Db
from lcdc_api.credito import usado
from lcdc_api.modelos import (
    TZ,
    Devolucion,
    Existencia,
    Factura,
    Pedido,
    PedidoEvento,
    PedidoLinea,
    Pieza,
    Regla,
    SapEstado,
    SapOrden,
    SapPago,
    SapVentaCalle,
    Tienda,
    Usuario,
    Vendedor,
)
from lcdc_api.piezas import LISTAS, foto_url

router = APIRouter(include_in_schema=False)
CENTAVO = Decimal("0.01")

ESTILO = """
/* Hallmark · component: sap-b1-simulator · genre: utilitarian · theme: SAP B1 9.3 classic (SIM-SAP design)
 * states: default · hover · focus · active · disabled · loading · error · success
 */
:root {
  --c-titulo: #2B4A6B; --c-titulo-texto: #FFFFFF; --c-sello: #E30613; --c-menu: #F0F0F0; --c-herr: #E4E9F0;
  --c-escritorio: #C9D3DE; --c-ventana-tit: #E8EEF5; --c-ventana: #F0F0F0; --c-borde: #A9B4C2;
  --c-campo: #FFFFFF; --c-campo-gris: #E6E6E6; --c-udf: #FFF3CC; --c-flecha: #F5A000;
  --c-grid-cab: #DCE3EC; --c-grid-zebra: #F3F6F9; --c-grid-sel: #FFE699; --c-boton: #F7D56B;
  --c-texto: #1A1A1A; --c-suave: #545454; --c-rojo: #CC0000; --c-verde: #1E8E3E; --c-foco: #2B4A6B;
  --f: Arial, "Helvetica Neue", Helvetica, sans-serif;
}
* { box-sizing: border-box; }
html, body { overflow-x: clip; }
body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; background: var(--c-escritorio);
  color: var(--c-texto); font: 13px/1.35 var(--f); }
a { color: inherit; }
.titulo { display: flex; justify-content: space-between; align-items: center; gap: 8px; background: var(--c-titulo);
  color: var(--c-titulo-texto); padding: 6px 10px; font-weight: 700; }
.sello { background: var(--c-sello); padding: 2px 8px; font-size: 12px; white-space: nowrap; }
.menu { display: flex; flex-wrap: wrap; gap: 2px 18px; background: var(--c-menu); padding: 5px 10px;
  border-bottom: 1px solid var(--c-borde); }
.menu a { text-decoration: none; padding: 2px 4px; }
.menu a:hover, .menu a:focus-visible { background: var(--c-grid-sel); outline: none; }
.menu a[aria-current="page"] { font-weight: 700; }
.herr { background: var(--c-herr); padding: 6px 10px; border-bottom: 1px solid var(--c-borde); color: var(--c-suave); }
.escritorio { flex: 1; display: grid; gap: 14px; padding: 14px; align-items: start;
  grid-template-columns: minmax(0, 1fr); }
@media (min-width: 1100px) { .escritorio.dos { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); } }
.ventana { background: var(--c-ventana); border: 1px solid var(--c-borde); box-shadow: 0 1px 2px rgb(0 0 0 / .15);
  min-width: 0; }
.ventana > h2 { margin: 0; display: flex; justify-content: space-between; background: var(--c-ventana-tit);
  border-bottom: 1px solid var(--c-borde); padding: 5px 8px; font-size: 13px; }
.ventana > h2 span { color: var(--c-suave); font-weight: 400; letter-spacing: 4px; }
.cuerpo { padding: 10px; display: grid; gap: 10px; }
.campos { display: grid; gap: 6px 16px; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 700px) { .campos { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
.campo { display: grid; grid-template-columns: 11em minmax(0, 1fr); align-items: center; gap: 6px; }
.campo label { color: var(--c-texto); }
.campo label.flecha::before { content: ""; display: inline-block; width: 9px; height: 9px; margin-right: 5px;
  background: var(--c-flecha); }
.valor { background: var(--c-campo); border: 1px solid var(--c-borde); padding: 3px 6px; min-height: 23px;
  overflow-wrap: anywhere; }
.valor.gris { background: var(--c-campo-gris); }
.valor.udf { background: var(--c-udf); }
.valor.fuerte { font-weight: 700; }
.pestanas { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--c-borde); }
.pestanas span { padding: 4px 14px; border: 1px solid var(--c-borde); border-bottom: 0; background: var(--c-menu); }
.pestanas span.activa { background: var(--c-campo); font-weight: 700; }
.tabla { overflow-x: auto; border: 1px solid var(--c-borde); background: var(--c-campo); }
table { border-collapse: collapse; width: 100%; }
th, td { padding: 4px 6px; text-align: left; border-right: 1px solid #DDE3EA; white-space: nowrap; }
th { background: var(--c-grid-cab); font-weight: 700; }
tbody tr:nth-child(even) { background: var(--c-grid-zebra); }
tbody tr.sel { background: var(--c-grid-sel); }
tbody tr:hover { background: #FFF1C2; }
td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
td a { text-decoration: none; display: block; }
td a:focus-visible { outline: 2px solid var(--c-foco); }
.rojo { color: var(--c-rojo); }
.verde { color: var(--c-verde); font-weight: 700; }
.botones { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; }
.botones div { display: flex; flex-wrap: wrap; gap: 8px; }
button, .boton { font: 13px var(--f); padding: 5px 16px; min-height: 30px; border: 1px solid var(--c-borde);
  background: var(--c-campo); color: var(--c-texto); cursor: pointer; text-decoration: none; display: inline-flex;
  align-items: center; white-space: nowrap; }
button.prim, .boton.prim { background: var(--c-boton); font-weight: 700; }
button:hover, .boton:hover { filter: brightness(.96); }
button:active, .boton:active { transform: translateY(1px); }
button:focus-visible, .boton:focus-visible, input:focus-visible, select:focus-visible {
  outline: 2px solid var(--c-foco); outline-offset: 1px; }
button:disabled { opacity: .5; cursor: not-allowed; }
button[aria-busy="true"] { cursor: progress; opacity: .7; }
input, select { font: 13px var(--f); padding: 3px 6px; border: 1px solid var(--c-borde); min-height: 25px;
  background: var(--c-campo); width: 100%; }
.estado { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; background: var(--c-menu);
  border-top: 1px solid var(--c-borde); padding: 5px 10px; color: var(--c-suave); }
.aviso { padding: 8px; border-left: 4px solid var(--c-flecha); background: var(--c-udf); }
.login { max-width: 560px; margin: 40px auto; width: calc(100% - 32px); }
.foto { width: 160px; height: 120px; object-fit: contain; background: var(--c-campo); border: 1px solid var(--c-borde); }
@media (prefers-reduced-motion: reduce) { button:active, .boton:active { transform: none; } }
"""

SCRIPT = """<script>
document.querySelectorAll("form[method=post]").forEach(function (f) {
  f.addEventListener("submit", function (e) {
    var b = e.submitter; if (b) { b.setAttribute("aria-busy", "true"); setTimeout(function () { b.disabled = true; }, 0); }
  });
});
</script>"""

MENU = [("/ordenes", "Órdenes de venta"), ("/socios", "Socios de negocios"), ("/articulos", "Artículos"),
        ("/borradores", "Aprobaciones"), ("/facturas", "Facturas"), ("/notas", "Notas de crédito"),
        ("/vendedores", "Vendedores")]


def _rd(x) -> str:
    return f"{Decimal(str(x)):,.2f}"


def _ncf(numero: str, tipo: str) -> str:
    """Número de comprobante fiscal de la demo: B01 para facturas, B04 para notas de crédito."""
    return ("B01" if tipo == "factura" else "B04") + numero.split("-")[1].rjust(8, "0")[-8:]


async def _pagina(db, titulo: str, activo: str, contenido: str, estado: str, usuario: str | None,
                  dos: bool = False, status: int = 200) -> HTMLResponse:
    await reloj.cargar(db)
    en_linea = (await db.get(SapEstado, 1) or SapEstado(en_linea=True)).en_linea
    menu = "".join(f'<a href="{h}"{" aria-current=page" if h == activo else ""}>{t}</a>' for h, t in MENU)
    sello = "SAP B1 9.3 · SIMULADO" if en_linea else "SAP B1 9.3 · SIMULADO · FUERA DE LÍNEA"
    html = f"""<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{escape(titulo)} · SAP simulado</title>
<style>{ESTILO}</style></head><body>
<header class="titulo"><span>SAP Business One 9.3 (simulado) – La Casa del Colt, SRL · usuario
{escape(usuario or "wbatista")}</span><span class="sello">{sello}</span></header>
<nav class="menu" aria-label="Módulos">{menu}</nav>
<div class="herr" aria-hidden="true">Archivo · Modificar · Vista · Datos · Ir a · Herramientas · Ventana · Ayuda</div>
<main class="escritorio{' dos' if dos else ''}">{contenido}</main>
<footer class="estado"><span>{escape(estado)}</span><span>Base: SBO_LACASADELCOLT · Servidor: SAPSQL01 (simulado) ·
{reloj.ahora():%d/%m/%Y %H:%M}</span></footer>{SCRIPT}</body></html>"""
    return HTMLResponse(html, status_code=status)


def _ventana(titulo: str, cuerpo: str) -> str:
    return f'<section class="ventana" aria-label="{escape(titulo)}"><h2>{escape(titulo)}<span aria-hidden="true">_ □ ×' \
           f'</span></h2><div class="cuerpo">{cuerpo}</div></section>'


def _campo(etiqueta: str, valor, clase: str = "", flecha: bool = False) -> str:
    return (f'<div class="campo"><label{" class=flecha" if flecha else ""}>{escape(etiqueta)}</label>'
            f'<div class="valor {clase}">{escape(str(valor)) if valor is not None else ""}</div></div>')


def _tabla(cabeza: list[tuple[str, bool]], filas: list[list[str]], sel: int | None = None,
           clases: list[str] | None = None) -> str:
    th = "".join(f'<th class="{"num" if n else ""}">{escape(c)}</th>' for c, n in cabeza)
    cuerpo = []
    for i, fila in enumerate(filas):
        tds = "".join(f'<td class="{"num" if cabeza[j][1] else ""}">{v}</td>' for j, v in enumerate(fila))
        clase = " ".join(x for x in ("sel" if i == sel else "", (clases or [""] * len(filas))[i]) if x)
        cuerpo.append(f'<tr class="{clase}">{tds}</tr>')
    if not filas:
        cuerpo.append(f'<tr><td colspan="{len(cabeza)}">Sin registros.</td></tr>')
    return f'<div class="tabla"><table><thead><tr>{th}</tr></thead><tbody>{"".join(cuerpo)}</tbody></table></div>'


def _enlace(href: str, texto: str) -> str:
    return f'<a href="{escape(href)}">{escape(texto)}</a>'


# --- SIM-SAP-01 Inicio de sesión ----------------------------------------------------------------

@router.get("/", response_class=HTMLResponse)
async def login(db: Db, sap_usuario: Annotated[str | None, Cookie()] = None):
    empresas = _tabla([("#", False), ("Nombre de la empresa", False), ("Base de datos", False),
                       ("Localización", False)],
                      [["1", "La Casa del Colt, SRL", "SBO_LACASADELCOLT", "Rep. Dominicana"],
                       ["2", "La Casa del Colt · PRUEBAS", "SBO_LCDC_TEST", "Rep. Dominicana"],
                       ["3", "Importadora Colt Este", "SBO_COLTESTE", "Rep. Dominicana"]], sel=0)
    cuerpo = f"""<form method="post" action="/entrar" class="cuerpo" style="padding:0">
<div class="campo"><label for="u">Usuario</label><input id="u" name="usuario" value="wbatista" required></div>
<div class="campo"><label for="c">Contraseña</label><input id="c" name="clave" type="password" value="demo"></div>
{_campo("Idioma", "Español (Latinoamérica)", "gris")}
<p style="margin:0">Elegir empresa</p>{empresas}
<div class="botones"><div><button class="prim" type="submit">Aceptar</button>
<a class="boton" href="/ordenes">Cancelar</a></div><button type="button" disabled>Cambiar servidor</button></div></form>"""
    contenido = f'<div class="login">{_ventana("Inicio de sesión · SAP Business One 9.3", cuerpo)}</div>'
    return await _pagina(db, "Inicio de sesión", "", contenido, "Esperando inicio de sesión", sap_usuario)


@router.post("/entrar")
async def entrar(usuario: Annotated[str, Form()] = "wbatista"):
    r = RedirectResponse("/ordenes", status_code=303)
    r.set_cookie("sap_usuario", usuario.strip()[:30] or "wbatista", httponly=True, samesite="lax")
    return r


# --- SIM-SAP-02 Orden de venta ------------------------------------------------------------------

@router.get("/ordenes", response_class=HTMLResponse)
async def ordenes(db: Db, n: int | None = None, sap_usuario: Annotated[str | None, Cookie()] = None):
    lista = list(await db.scalars(select(SapOrden).order_by(SapOrden.doc_num.desc()).limit(40)))
    tiendas = {t.id: t for t in await db.scalars(select(Tienda))}
    sel = next((i for i, o in enumerate(lista) if o.doc_num == n), 0) if lista else None
    filas = [[str(i + 1), _enlace(f"/ordenes?n={o.doc_num}", str(o.doc_num)),
              escape(tiendas[o.card_code].nombre if o.card_code in tiendas else o.card_code), _rd(o.total), "Portal B2B"]
             for i, o in enumerate(lista)]
    izquierda = _ventana("Lista de órdenes de venta", _campo("Origen", "Todos") + _tabla(
        [("#", False), ("N.º", False), ("Cliente", False), ("Total RD$", True), ("Origen", False)], filas, sel))
    if sel is None:
        return await _pagina(db, "Órdenes de venta", "/ordenes", izquierda, "Sin órdenes", sap_usuario)
    o = lista[sel]
    t = tiendas.get(o.card_code)
    p = await db.scalar(select(Pedido).where(Pedido.numero == pedidos.numero_de(o.num_at_card)))
    contacto = await db.scalar(select(Usuario.nombre).where(Usuario.tienda_id == o.card_code,
                                                            Usuario.rol == "tienda-dueno").limit(1))
    v = await db.get(Vendedor, o.vendedor) if o.vendedor else None
    nombres = dict((await db.execute(select(Pieza.codigo, Pieza.nombre).where(
        Pieza.codigo.in_([x["ItemCode"] for x in o.lineas])))).all())
    confirmar = set(await db.scalars(select(PedidoLinea.codigo).where(PedidoLinea.pedido == (p.numero if p else 0),
                                                                     PedidoLinea.por_confirmar)))
    lineas = [[str(i), f'<span class="flecha"></span>{escape(x["ItemCode"])}',
               escape(nombres.get(x["ItemCode"], "") + (" (por confirmar)" if x["ItemCode"] in confirmar else "")),
               str(x["Quantity"]), _rd(x["UnitPrice"]), escape(x["WarehouseCode"].upper()),
               _rd(Decimal(str(x["UnitPrice"])) * x["Quantity"])] for i, x in enumerate(o.lineas, start=1)]
    itbis = (o.total * Decimal("0.18")).quantize(CENTAVO)
    canal = {"app": "App", "web": "Web", "whatsapp": "WhatsApp"}.get(p.canal if p else "", "B2B")
    facturada = p.factura if p else None
    accion = (f'<a class="boton" href="/facturas?numero={facturada}">Ver factura {facturada}</a>' if facturada else
              f'<form method="post" action="/ordenes/{o.doc_num}/facturar"><button type="submit">Copiar a ▸ Factura de'
              ' clientes</button></form>')
    cuerpo = f"""<div class="campos"><div style="display:grid;gap:6px">
{_campo("Cliente", t.codigo_sap if t else o.card_code, "fuerte", True)}{_campo("Nombre", t.nombre if t else "")}
{_campo("Persona de contacto", contacto)}{_campo("Referencia cliente", f"{canal} · {o.num_at_card}")}
{_campo("Origen", "Portal B2B", "udf fuerte")}</div><div style="display:grid;gap:6px">
{_campo("N.º", o.doc_num, "gris")}{_campo("Estado", "Cerrado" if facturada else "Abierto", "gris")}
{_campo("Fecha contabilización", f"{o.fecha.astimezone(TZ):%d/%m/%Y}")}
{_campo("Fecha de entrega", f"{o.fecha.astimezone(TZ) + timedelta(days=1):%d/%m/%Y}")}
{_campo("Fecha documento", f"{o.fecha.astimezone(TZ):%d/%m/%Y}")}</div></div>
<div class="pestanas"><span class="activa">Contenido</span><span>Logística</span><span>Finanzas</span><span>Anexos</span></div>
{_tabla([("#", False), ("Número de artículo", False), ("Descripción", False), ("Cantidad", True), ("Precio", True),
         ("Almacén", False), ("Total", True)], lineas)}
<div class="campos"><div style="display:grid;gap:6px">{_campo("Empleado de ventas", v.nombre if v else "—", "", True)}
{_campo("Propietario", "Interfaz B2B")}{_campo("Comentarios", o.comentarios or "")}</div>
<div style="display:grid;gap:6px">{_campo("Total antes descuento", _rd(o.total))}
{_campo("Impuesto (ITBIS 18 %)", _rd(itbis))}{_campo("Total del documento", _rd(o.total + itbis), "fuerte")}</div></div>
<div class="botones"><div><a class="boton prim" href="/ordenes">OK</a><a class="boton" href="/ordenes">Cancelar</a></div>
<div>{accion}</div></div>"""
    estado = f"Orden de venta {o.doc_num} · creada por interfaz B2B (DI API) · {o.fecha.astimezone(TZ):%H:%M:%S}"
    return await _pagina(db, "Orden de venta", "/ordenes",
                         izquierda + _ventana(f"Orden de venta · {o.doc_num}", cuerpo), estado, sap_usuario, dos=True)


@router.post("/ordenes/{n}/facturar")
async def facturar(n: int, db: Db):
    o = await db.get(SapOrden, n)
    p = await db.scalar(select(Pedido).where(Pedido.numero == pedidos.numero_de(o.num_at_card))) if o else None
    if p is None:
        raise HTTPException(404, "No existe esa orden")
    if p.factura is None:
        f = await facturacion.facturar_pedido(db, p)
        await db.commit()
        await facturacion.avisar(db, f)
    return RedirectResponse(f"/facturas?numero={p.factura}", status_code=303)


# --- SIM-SAP-03 Socio de negocios ---------------------------------------------------------------

@router.get("/socios", response_class=HTMLResponse)
async def socios(db: Db, id: str | None = None, sap_usuario: Annotated[str | None, Cookie()] = None):
    tiendas = list(await db.scalars(select(Tienda).order_by(Tienda.codigo_sap)))
    sel = next((i for i, t in enumerate(tiendas) if t.id == id), 0)
    izquierda = _ventana("Socios de negocios", _tabla(
        [("Código", False), ("Nombre", False), ("Grupo", False)],
        [[_enlace(f"/socios?id={t.id}", t.codigo_sap), escape(t.nombre), escape(t.tipo)] for t in tiendas], sel))
    t = tiendas[sel]
    v = await db.get(Vendedor, t.vendedor)
    saldo = await usado(db, t)
    abiertos = await db.scalar(select(func.coalesce(func.sum(Pedido.total), 0)).where(
        Pedido.tienda_id == t.id, Pedido.factura.is_(None), Pedido.estado.not_in(("rechazado",))))
    dias = (await db.get(Regla, "bloqueo_por_atraso")).dias or 60
    hoy = reloj.hoy()
    facturas = list(await db.scalars(select(Factura).where(Factura.tienda_id == t.id, Factura.saldo > 0)
                                     .order_by(Factura.fecha)))
    filas = [[str(i), escape(_ncf(f.numero, f.tipo)), f"{f.vence:%d/%m/%Y}", str((hoy - f.fecha).days), _rd(f.saldo)]
             for i, f in enumerate(facturas, start=1)]
    clases = ["rojo" if f.vence < hoy else "" for f in facturas]
    rnc = t.rnc
    cuerpo = f"""<div class="campos"><div style="display:grid;gap:6px">{_campo("Código", t.codigo_sap, "fuerte", True)}
{_campo("Tipo", "Cliente", "gris")}{_campo("Nombre", t.nombre)}{_campo("Grupo", t.tipo)}
{_campo("RNC", f"{rnc[0]}-{rnc[1:3]}-{rnc[3:8]}-{rnc[8]}" if len(rnc) == 9 else rnc)}</div>
<div style="display:grid;gap:6px">{_campo("Moneda", "Peso dominicano (DOP)", "gris")}
{_campo("Saldo de cuenta", _rd(saldo), "fuerte")}{_campo("Pedidos", _rd(abiertos))}</div></div>
<div class="pestanas"><span>General</span><span>Personas de contacto</span><span>Direcciones</span>
<span class="activa">Condiciones de pago</span><span>Propiedades</span></div>
<div class="campos"><div style="display:grid;gap:6px">
{_campo("Condiciones de pago", f"Crédito {t.plazo_dias} días" if t.plazo_dias else "Contado")}
{_campo("Lista de precios", t.lista_precios, "fuerte")}{_campo("Límite de crédito", _rd(t.limite), "fuerte")}
{_campo("Empleado de ventas", v.nombre, "", True)}
{_campo("Bloqueado (U_Bloqueo)", "S – Sí" if t.bloqueada else "N – No", "udf")}
{_campo("Días de atraso para bloqueo (U_DiasBloq)", dias, "udf")}
{_campo("Piloto B2B (U_PilotoB2B)", "S – Sí" if t.piloto else "N – No", "udf")}</div>
<div><p style="margin:0 0 6px">Facturas abiertas</p>{_tabla([("#", False), ("Factura", False), ("Vencimiento", False),
                                                                ("Días", True), ("Saldo", True)], filas, clases=clases)}
</div></div><div class="botones"><div><a class="boton prim" href="/socios">OK</a></div>
<a class="boton" href="/facturas">Informe de antigüedad de saldos</a></div>"""
    return await _pagina(db, "Socio de negocios", "/socios",
                         izquierda + _ventana(f"Datos maestros socio de negocios · {t.codigo_sap}", cuerpo),
                         f"Socio {t.codigo_sap} · {t.nombre}", sap_usuario, dos=True)


# --- SIM-SAP-04 Datos maestros de artículo ------------------------------------------------------

@router.get("/articulos", response_class=HTMLResponse)
async def articulos(db: Db, q: str = "", codigo: str | None = None,
                    sap_usuario: Annotated[str | None, Cookie()] = None):
    stmt = select(Pieza).order_by(Pieza.codigo).limit(40)
    if q:
        patron = f"%{q.strip()}%"
        stmt = stmt.where(Pieza.codigo.ilike(patron) | Pieza.referencia.ilike(patron) | Pieza.nombre.ilike(patron))
    lista = list(await db.scalars(stmt))
    buscar = (f'<form method="get" action="/articulos" class="campo"><label for="q">Buscar</label>'
              f'<input id="q" name="q" value="{escape(q)}" placeholder="Código, referencia o descripción"></form>')
    p = await db.get(Pieza, codigo) if codigo else (lista[0] if lista else None)
    sel = next((i for i, x in enumerate(lista) if p and x.codigo == p.codigo), None)
    izquierda = _ventana("Artículos", buscar + _tabla([("Número", False), ("Descripción", False)],
                                                      [[_enlace(f"/articulos?q={q}&codigo={x.codigo}", x.codigo),
                                                        escape(x.nombre)] for x in lista], sel))
    if p is None:
        return await _pagina(db, "Artículos", "/articulos", izquierda, "Sin artículos", sap_usuario)
    comprometido = await db.scalar(select(func.coalesce(func.sum(PedidoLinea.cantidad), 0)).join(
        Pedido, Pedido.numero == PedidoLinea.pedido).where(PedidoLinea.codigo == p.codigo, Pedido.estado.in_(
            ("recibido", "en_espera_de_credito", "aprobado", "en_preparacion"))))
    filas = []
    for i, e in enumerate(await db.scalars(select(Existencia).where(Existencia.codigo == p.codigo)
                                           .order_by(Existencia.almacen)), start=1):
        compr = min(comprometido, e.cantidad) if e.almacen == "Duarte" else 0
        nombre = "Almacén Duarte (despacho)" if e.almacen == "Duarte" else f"Almacén {e.almacen}"
        filas.append([str(i), escape(e.almacen.upper()), nombre, str(e.cantidad), str(compr), "0",
                      f"<b>{e.cantidad - compr}</b>"])
    alternas = list(await db.scalars(select(Pieza.referencia).where(
        Pieza.categoria == p.categoria, Pieza.veh_modelo == p.veh_modelo, Pieza.codigo != p.codigo,
        Pieza.nombre.ilike(f"{p.nombre.split()[0]} %")).limit(2))) if p.veh_modelo else []
    foto = (f'<img class="foto" src="{escape(foto_url(p.fotos[0]))}" alt="Imagen del artículo">' if p.fotos
            else '<div class="foto" aria-label="Sin imagen"></div>')
    precios = [[str(i), n, _rd((p.precio * f).quantize(CENTAVO))] for i, (n, f) in enumerate(LISTAS.items(), start=1)]
    cuerpo = f"""<div class="campos"><div style="display:grid;gap:6px">{_campo("Número de artículo", p.codigo, "fuerte")}
{_campo("Descripción", p.nombre)}{_campo("Grupo de artículos", p.categoria.capitalize())}{_campo("Fabricante", p.marca)}
{_campo("Ref. fábrica (U_RefFab)", p.referencia, "udf")}{_campo("Ref. alternas (U_RefAlt)", " · ".join(alternas) or "—", "udf")}
</div><div>{foto}</div></div>
<div class="pestanas"><span>General</span><span>Datos de compras</span><span>Datos de ventas</span>
<span class="activa">Datos de inventario</span></div>
<p style="margin:0">Existencia por almacén</p>
{_tabla([("#", False), ("Código almacén", False), ("Nombre", False), ("En stock", True), ("Comprometido", True),
         ("Pedido", True), ("Disponible", True)], filas)}
<p style="margin:0">Precios por lista</p>{_tabla([("#", False), ("Lista de precios", False), ("Precio", True)], precios)}
<div class="botones"><div><a class="boton prim" href="/articulos">OK</a></div></div>"""
    return await _pagina(db, "Artículo", "/articulos", izquierda + _ventana(
        f"Datos maestros de artículo · {p.codigo}", cuerpo), f"Artículo {p.codigo}", sap_usuario, dos=True)


# --- SIM-SAP-05 Aprobaciones de borradores ------------------------------------------------------

@router.get("/borradores", response_class=HTMLResponse)
async def borradores(db: Db, sap_usuario: Annotated[str | None, Cookie()] = None, aviso: str | None = None):
    pendientes = list(await db.scalars(select(Pedido).where(
        (Pedido.estado == "en_espera_de_credito") | Pedido.requiere_gerente).order_by(Pedido.recibido)))
    decididos = list(await db.scalars(select(Pedido).join(PedidoEvento, PedidoEvento.pedido == Pedido.numero).where(
        PedidoEvento.estado == "en_espera_de_credito", Pedido.estado.not_in(("en_espera_de_credito",)))
        .distinct().order_by(Pedido.recibido.desc()).limit(5)))
    filas, clases = [], []
    for p in pendientes + decididos:
        t = await db.get(Tienda, p.tienda_id)
        saldo = await usado(db, t)
        exceso = max(Decimal(0), saldo + (p.total if p.estado == "en_espera_de_credito" else 0) - t.limite)
        if p in pendientes:
            decision = "Pendiente"
            accion = (f'<form method="post" action="/borradores/{p.id}" style="display:flex;gap:4px">'
                      f'<input name="comentario" aria-label="Comentario" placeholder="Comentario (U_ComentAut)">'
                      f'<button class="prim" name="decision" value="aprobado">Autorizar</button>'
                      f'<button name="decision" value="rechazado">Rechazar</button></form>')
        else:
            rechazado = p.estado == "rechazado"
            decision = f'<span class="{"rojo" if rechazado else "verde"}">{"Rechazado" if rechazado else "Autorizado"}</span>'
            accion = escape(p.motivo or "")
        canal = {"app": "App", "web": "Web", "whatsapp": "WhatsApp"}[p.canal]
        etapa = "Todo el stock" if p.requiere_gerente else "Crédito sobre el límite"
        filas.append([str(p.numero), f"{p.recibido.astimezone(TZ):%d/%m %H:%M}", escape(t.nombre), canal, etapa,
                      _rd(p.total), _rd(t.limite), _rd(saldo), f'<span class="rojo">{_rd(exceso)}</span>', decision,
                      accion])
        clases.append("")
    aviso_html = f'<p class="aviso" role="status">{escape(aviso)}</p>' if aviso else ""
    cuerpo = (f'{aviso_html}<div class="campos"><div style="display:grid;gap:6px">'
              f'{_campo("Etapa", "Crédito sobre el límite · Todo el stock")}{_campo("Autorizador", "wbatista · Wilson Batista")}'
              f'</div><div>{_campo("Estado", "Pendiente y recientes")}</div></div>'
              + _tabla([("Borrador", False), ("Fecha", False), ("Cliente", False), ("Origen", False), ("Etapa", False),
                        ("Total", True), ("Límite", True), ("Saldo", True), ("Exceso", True), ("Decisión", False),
                        ("Comentario (U_ComentAut)", False)], filas, clases=clases)
              + '<p style="margin:0;color:var(--c-suave)">Al autorizar, el borrador pasa a orden de venta por la cola '
                'de la interfaz B2B.</p>')
    return await _pagina(db, "Aprobaciones", "/borradores", _ventana(
        "Informe de estado de autorización · borradores", cuerpo), f"{len(pendientes)} borradores pendientes",
        sap_usuario)


@router.post("/borradores/{id}")
async def decidir(id: str, db: Db, decision: Annotated[str, Form()], comentario: Annotated[str, Form()] = ""):
    numero = pedidos.numero_de(id)
    p = await db.get(Pedido, numero) if numero else None
    if p is None or decision not in ("aprobado", "rechazado"):
        raise HTTPException(404, "No existe")
    rol = "lcdc-gerencia" if p.requiere_gerente else "lcdc-credito"
    try:
        await pedidos.cambiar_estado(db, p, decision, rol, comentario.strip() or None)
    except pedidos.ErrorPedido as e:
        return RedirectResponse(f"/borradores?aviso={quote(e.mensaje)}", status_code=303)
    await db.commit()
    return RedirectResponse(f"/borradores?aviso={quote(f'Borrador {p.numero} {decision}')}", status_code=303)


# --- SIM-SAP-06 y 07 Factura y nota de crédito --------------------------------------------------

async def _documento(db, tipo: str, numero: str | None, usuario: str | None, activo: str, aviso: str | None):
    lista = list(await db.scalars(select(Factura).where(Factura.tipo == tipo).order_by(Factura.numero.desc())
                                  .limit(40)))
    tiendas = {t.id: t for t in await db.scalars(select(Tienda))}
    sel = next((i for i, f in enumerate(lista) if f.numero == numero), 0) if lista else None
    nombre = "Facturas de clientes" if tipo == "factura" else "Notas de crédito de clientes"
    izquierda = _ventana(nombre, _tabla([("NCF", False), ("Cliente", False), ("Total", True)], [
        [_enlace(f"{activo}?numero={f.numero}", _ncf(f.numero, tipo)), escape(tiendas[f.tienda_id].nombre),
         _rd(f.monto)] for f in lista], sel))
    if sel is None:
        return await _pagina(db, nombre, activo, izquierda, "Sin documentos", usuario)
    f = lista[sel]
    t = tiendas[f.tienda_id]
    p = await db.get(Pedido, f.pedido) if f.pedido else None
    filas, subtotal = [], Decimal(0)
    devolucion = await db.scalar(select(Devolucion).where(Devolucion.nota_credito == f.numero)) \
        if tipo == "nota_credito" else None
    if tipo == "factura" and p:
        for i, x in enumerate(await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero)
                                               .order_by(PedidoLinea.codigo)), start=1):
            pieza = await db.get(Pieza, x.codigo)
            subtotal += x.precio * x.cantidad
            filas.append([str(i), escape(x.codigo), escape(pieza.nombre), str(x.cantidad), _rd(x.precio), "ITBIS18",
                          escape(p.almacen.upper()), _rd(x.precio * x.cantidad)])
    elif devolucion:
        linea = await db.scalar(select(PedidoLinea).where(PedidoLinea.pedido == p.numero,
                                                          PedidoLinea.codigo == devolucion.codigo))
        pieza = await db.get(Pieza, devolucion.codigo)
        subtotal = linea.precio * devolucion.cantidad
        filas.append(["1", escape(devolucion.codigo), escape(f"{pieza.nombre} · {devolucion.motivo}"),
                      str(devolucion.cantidad), _rd(linea.precio), "ITBIS18", "DUARTE", _rd(subtotal)])
    else:
        subtotal = (f.monto / Decimal("1.18")).quantize(CENTAVO)
        detalle = "Mercancía según orden de venta" if tipo == "factura" else "Crédito aplicado a la factura"
        filas.append(["1", "—", detalle, "1", _rd(subtotal), "ITBIS18", "DUARTE", _rd(subtotal)])
    itbis = f.monto - subtotal
    base = (f"Orden de venta {p.orden_sap}" if tipo == "factura" and p and p.orden_sap else
            f"Devolución {devolucion.id}" if devolucion else "—")
    if tipo == "nota_credito" and p and p.factura:
        base = f"Factura {_ncf(p.factura, 'factura')}" + (f" · devolución {devolucion.id}" if devolucion else "")
    abierto = f.saldo > 0
    pdf = facturacion.url_pdf(f.numero)
    pagos_sap = [x for x in await db.scalars(select(SapPago).where(SapPago.card_code == f.tienda_id))
                 if any(i.get("InvoiceNumber") == f.numero for i in x.facturas)] if tipo == "factura" else []
    tabla_pagos = ("<p style=\"margin:0\">Pagos recibidos aplicados</p>" + _tabla(
        [("N.º", False), ("Fecha", False), ("Medio", False), ("Total", True)],
        [[str(x.doc_num), f"{x.fecha.astimezone(TZ):%d/%m/%Y}", escape(x.metodo), _rd(x.total)] for x in pagos_sap])
        if pagos_sap else "")
    aviso_html = f'<p class="aviso" role="status">{escape(aviso)}</p>' if aviso else ""
    comprobante = "B01 · Crédito fiscal" if tipo == "factura" else "B04 · Nota de crédito"
    rnc = t.rnc
    cuerpo = f"""{aviso_html}<div class="campos"><div style="display:grid;gap:6px">
{_campo("Cliente", t.codigo_sap, "fuerte", True)}{_campo("Nombre", t.nombre)}
{_campo("RNC", f"{rnc[0]}-{rnc[1:3]}-{rnc[3:8]}-{rnc[8]}" if len(rnc) == 9 else rnc)}
{_campo("Tipo de comprobante", comprobante, "udf")}{_campo("Documento base", base, "", True)}</div>
<div style="display:grid;gap:6px">{_campo("N.º", f.numero, "gris")}{_campo("NCF", _ncf(f.numero, tipo), "fuerte")}
{_campo("Fecha contabilización", f"{f.fecha:%d/%m/%Y}")}
{_campo("Fecha de vencimiento", f"{f.vence:%d/%m/%Y}" if tipo == "factura" else "—")}
{_campo("Estado", "Abierto" if abierto and tipo == "factura" else "Cerrado", "gris")}</div></div>
<div class="pestanas"><span class="activa">Contenido</span><span>Logística</span><span>Finanzas</span><span>Anexos</span></div>
{_tabla([("#", False), ("Número de artículo", False), ("Descripción", False), ("Cantidad", True), ("Precio", True),
         ("ITBIS", False), ("Almacén", False), ("Total", True)], filas)}
<div class="campos"><div style="display:grid;gap:6px">
{_campo("Comentarios", f"Basado en pedido B2B {p.id} ({p.canal})" if p else "Saldo inicial migrado")}</div>
<div style="display:grid;gap:6px">{_campo("Total antes descuento", _rd(subtotal))}
{_campo("Impuesto (ITBIS 18 %)", _rd(itbis))}{_campo("Total del documento", _rd(f.monto), "fuerte")}
{_campo("Saldo", _rd(f.saldo)) if tipo == "factura" else ""}</div></div>
{tabla_pagos}
<div class="botones"><div><a class="boton prim" href="{activo}">OK</a>
<a class="boton" href="{escape(pdf)}" target="_blank" rel="noopener">Imprimir</a>
<form method="post" action="{activo}/{f.numero}/correo"><button type="submit">Enviar por correo</button></form></div>
{'<a class="boton" href="/notas">Copiar a ▸ Nota de crédito</a>' if tipo == "factura" else ""}</div>"""
    titulo = f"{'Factura' if tipo == 'factura' else 'Nota de crédito'} de clientes · {_ncf(f.numero, tipo)}"
    estado = (f"Factura creada desde la orden {p.orden_sap}" if tipo == "factura" and p else
              f"Nota de crédito aplicada a {base}" if tipo == "nota_credito" else f"Documento {f.numero}")
    return await _pagina(db, titulo, activo, izquierda + _ventana(titulo, cuerpo), estado, usuario, dos=True)


@router.get("/facturas", response_class=HTMLResponse)
async def facturas(db: Db, numero: str | None = None, aviso: str | None = None,
                   sap_usuario: Annotated[str | None, Cookie()] = None):
    return await _documento(db, "factura", numero, sap_usuario, "/facturas", aviso)


@router.get("/notas", response_class=HTMLResponse)
async def notas(db: Db, numero: str | None = None, aviso: str | None = None,
                sap_usuario: Annotated[str | None, Cookie()] = None):
    return await _documento(db, "nota_credito", numero, sap_usuario, "/notas", aviso)


@router.post("/{seccion}/{numero}/correo")
async def correo(seccion: str, numero: str, db: Db):
    f = await db.get(Factura, numero)
    if f is None or seccion not in ("facturas", "notas"):
        raise HTTPException(404, "No existe")
    salio = await facturacion.avisar(db, f)
    aviso = "Correo enviado al cliente" if salio else "No salió el correo"
    return RedirectResponse(f"/{seccion}?numero={numero}&aviso={quote(aviso)}", status_code=303)


@router.get("/vendedores.csv")
async def vendedores_csv(db: Db):
    from lcdc_api.exportar import csv_respuesta

    hoy = reloj.hoy()
    ventas = dict((await db.execute(select(SapOrden.vendedor, func.sum(SapOrden.total)).where(
        func.date(SapOrden.fecha) >= hoy.replace(day=1)).group_by(SapOrden.vendedor))).all())
    calle = dict((await db.execute(select(SapVentaCalle.vendedor, SapVentaCalle.monto)
                                   .where(SapVentaCalle.mes == f"{hoy:%Y-%m}"))).all())
    filas = []
    for v in await db.scalars(select(Vendedor).order_by(func.length(Vendedor.codigo), Vendedor.codigo)):
        b2b, en_calle = ventas.get(v.codigo, Decimal(0)), calle.get(v.codigo, Decimal(0))
        filas.append([v.codigo, v.nombre, v.ruta, f"{b2b:.2f}", f"{en_calle:.2f}", f"{v.comision_pct}",
                      f"{((b2b + en_calle) * v.comision_pct / 100).quantize(CENTAVO):.2f}"])
    return csv_respuesta(f"comisiones-{hoy:%Y-%m}", ["Código", "Vendedor", "Ruta", "Ventas B2B", "Ventas calle",
                                                     "% comisión", "Comisión"], filas)


# --- SIM-SAP-08 Vendedores y comisiones ---------------------------------------------------------

@router.get("/vendedores", response_class=HTMLResponse)
async def vendedores(db: Db, sap_usuario: Annotated[str | None, Cookie()] = None):
    hoy = reloj.hoy()
    desde = hoy.replace(day=1)
    regla = (await db.get(Regla, "comision")).valor
    ventas = dict((await db.execute(select(SapOrden.vendedor, func.sum(SapOrden.total)).where(
        func.date(SapOrden.fecha) >= desde).group_by(SapOrden.vendedor))).all())
    clientes = dict((await db.execute(select(Tienda.vendedor, func.count()).group_by(Tienda.vendedor))).all())
    calle = dict((await db.execute(select(SapVentaCalle.vendedor, SapVentaCalle.monto)
                                   .where(SapVentaCalle.mes == f"{hoy:%Y-%m}"))).all())
    filas = []
    for i, v in enumerate(await db.scalars(select(Vendedor).order_by(func.length(Vendedor.codigo), Vendedor.codigo)),
                          start=1):
        b2b = ventas.get(v.codigo, Decimal(0))
        en_calle = calle.get(v.codigo, Decimal(0))
        comision = ((b2b + en_calle) * v.comision_pct / 100).quantize(CENTAVO)
        filas.append([str(i), v.codigo, escape(v.nombre), escape(v.ruta), str(clientes.get(v.codigo, 0)), _rd(b2b),
                      _rd(en_calle), f"{v.comision_pct} %", f"<b>{_rd(comision)}</b>"])
    nombre_regla = "Vendedor asignado" if regla == "vendedor_asignado" else "Vendedor de planta"
    cuerpo = f"""<div class="campos"><div style="display:grid;gap:6px">
{_campo("Período", f"{desde:%d/%m/%Y} – {hoy:%d/%m/%Y}")}{_campo("Regla de comisión (U_ReglaCom)", nombre_regla, "udf")}
</div></div>
{_tabla([("#", False), ("Código", False), ("Vendedor", False), ("Ruta", False), ("Clientes", True),
         ("Ventas B2B", True), ("Ventas calle", True), ("% comisión", True), ("Comisión RD$", True)], filas)}
<p style="margin:0;color:var(--c-suave)">Ventas B2B: órdenes de venta del portal sin ITBIS. Ventas de calle: las de
la ruta, que ya estaban en SAP (datos de ejemplo). Comisión = (B2B + calle) × %. La regla se cambia en el backoffice.</p>
<div class="botones"><div><a class="boton prim" href="/vendedores">OK</a></div>
<a class="boton" href="/vendedores.csv">Exportar a Excel</a></div>"""
    return await _pagina(db, "Vendedores", "/vendedores", _ventana(
        f"Empleados del departamento de ventas · comisiones {desde:%m/%Y}", cuerpo),
        f"Comisiones del mes · regla: {nombre_regla.lower()}", sap_usuario)
