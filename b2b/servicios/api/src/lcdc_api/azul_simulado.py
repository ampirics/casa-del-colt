"""Azul simulado (puerto 4150): la página de pago a la que la app manda al cliente. Imita la pasarela sin usar
su marca. La tarjeta nunca llega a la API: aquí se decide el resultado y se le avisa a la API, firmado.

Tarjetas de prueba (cualquier vencimiento futuro y CVV):
  termina en 2231  aprobada
  termina en 0051  rechazada, código 51 (fondos insuficientes)
  termina en 0010  pide la verificación del banco; cualquier código de 6 dígitos la aprueba
  otra             rechazada, código 05 (no autorizada)

Correr: uvicorn lcdc_api.azul_simulado:app --port 4150
"""

import hashlib
import hmac
import json
import secrets
from datetime import date, datetime
from decimal import Decimal
from html import escape
from typing import Annotated

import httpx
from fastapi import FastAPI, Form, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlalchemy import select

from lcdc_api.auth import Db
from lcdc_api.config import get_settings
from lcdc_api.modelos import TZ, AzulSesion, AzulTarjeta

app = FastAPI(title="Azul simulado")


class NuevaSesion(BaseModel):
    pago: str
    monto: Decimal
    descripcion: str
    cliente: str | None = None  # para ofrecerle sus tarjetas guardadas


@app.post("/sesiones")
async def abrir(datos: NuevaSesion, db: Db):
    s = await db.get(AzulSesion, datos.pago)
    if s is None:
        db.add(AzulSesion(pago=datos.pago, monto=datos.monto, descripcion=datos.descripcion, cliente=datos.cliente,
                          estado="pendiente", creado=datetime.now(TZ)))
        await db.commit()
    return {"ruta": f"/pagar/{datos.pago}"}


@app.get("/salud", include_in_schema=False)
async def salud():
    return {"ok": True}


# --- Aviso a la API -----------------------------------------------------------------------------

def cliente_aviso() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=5)


async def _avisar(s: AzulSesion) -> bool:
    cfg = get_settings()
    cuerpo = json.dumps({"pago": s.pago, "resultado": "aprobado" if s.estado == "aprobada" else "rechazado",
                         "autorizacion": s.autorizacion, "mensaje": s.mensaje}).encode()
    firma = hmac.new(cfg.AZUL_SECRETO.encode(), cuerpo, hashlib.sha256).hexdigest()
    try:
        async with cliente_aviso() as c:
            r = await c.post(cfg.AVISO_URL, content=cuerpo,
                             headers={"Content-Type": "application/json", "X-Firma": firma})
            s.avisado = r.is_success
    except httpx.HTTPError:
        s.avisado = False
    return s.avisado


async def _cerrar(db, s: AzulSesion, estado: str, mensaje: str) -> None:
    s.estado, s.mensaje = estado, mensaje
    s.rrn = f"{secrets.randbelow(10**12):012d}"
    s.autorizacion = f"{secrets.randbelow(10**6):06d}" if estado == "aprobada" else None
    if estado == "aprobada" and s.por_guardar and s.cliente:
        g = s.por_guardar
        ya = await db.scalar(select(AzulTarjeta).where(AzulTarjeta.cliente == s.cliente,
                                                       AzulTarjeta.ultimos4 == g["ultimos4"],
                                                       AzulTarjeta.vence == g["vence"]))
        if ya is None:
            db.add(AzulTarjeta(id=secrets.token_hex(16), cliente=s.cliente, marca=g["marca"], ultimos4=g["ultimos4"],
                               vence=g["vence"], titular=None, creada=datetime.now(TZ)))
    s.por_guardar = None
    await _avisar(s)
    await db.commit()


# --- Página -------------------------------------------------------------------------------------

def _rd(monto: Decimal) -> str:
    return f"RD$ {monto:,.2f}"


ESTILO = """
/* Hallmark · component: payment-page · genre: utilitarian · theme: Pista (locked, b2b/diseno)
 * states: default · hover · focus · active · disabled · loading · error · success
 */
:root {
  --color-papel: #F2F2F2; --color-tarjeta: #FFFFFF; --color-tinta: #111111; --color-negro: #000000;
  --color-borde: #E0E0E0; --color-suave: #545454; --color-tenue: #8A8A8A;
  --color-barra: #0B2D5B; --color-barra-texto: #FFFFFF; --color-barra-tenue: #C9CFD6;
  --color-rojo: #ED1821; --color-rojo-presionado: #B80F17; --color-rojo-suave: #FDE8E9;
  --color-exito: #178A4C; --color-exito-suave: #E3F2E8; --color-ambar: #8A5300; --color-ambar-suave: #FFF1D6;
  --font-cuerpo: "Barlow", "Segoe UI", system-ui, sans-serif;
  --font-numeros: "Roboto Condensed", "Arial Narrow", "Segoe UI", system-ui, sans-serif;
  --radius: 4px; --space-xs: 4px; --space-sm: 8px; --space-md: 16px; --space-lg: 24px; --space-xl: 32px;
  --ease-out: cubic-bezier(0.2, 0, 0, 1); --dur: 120ms;
}
*, *::before, *::after { box-sizing: border-box; }
html, body { overflow-x: clip; }
body { margin: 0; background: var(--color-papel); color: var(--color-tinta);
  font-family: var(--font-cuerpo); font-size: 16px; line-height: 1.5; }
main { max-width: 480px; margin: 0 auto; padding: var(--space-md); }
@media (min-width: 768px) { main { padding: var(--space-xl) var(--space-lg); } }
.tarjeta { background: var(--color-tarjeta); border: 1px solid var(--color-borde); border-radius: var(--radius); }
.barra { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-xs) var(--space-md);
  background: var(--color-barra); color: var(--color-barra-texto); padding: var(--space-md) var(--space-lg);
  border-radius: var(--radius) var(--radius) 0 0; }
.barra strong { font-size: 14px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.barra span { font-size: 14px; color: var(--color-barra-tenue); }
.cuerpo { padding: var(--space-lg); display: grid; gap: var(--space-md); }
.campos { display: grid; gap: var(--space-md); }
fieldset { border: 1px solid var(--color-borde); border-radius: var(--radius); margin: 0; padding: var(--space-md); }
legend { font-size: 13px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--color-suave); padding: 0 var(--space-xs); }
label.opcion { display: flex; align-items: center; gap: var(--space-sm); min-height: 44px; font-size: 16px;
  font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--color-tinta); }
label.opcion input { width: 20px; min-height: 20px; accent-color: var(--color-negro); }
.etiqueta { margin: 0; font-size: 14px; color: var(--color-suave); }
.monto { margin: 0; font-family: var(--font-numeros); font-weight: 700; font-size: 40px; line-height: 1.1;
  overflow-wrap: anywhere; min-width: 0; }
.concepto { margin: 0; font-size: 14px; color: var(--color-tenue); overflow-wrap: anywhere; }
label { display: grid; align-content: start; gap: var(--space-sm);
  font-size: 13px; font-weight: 700; letter-spacing: 0.06em;
  text-transform: uppercase; color: var(--color-suave); }
input { width: 100%; min-height: 56px; padding: 0 var(--space-md); border: 1px solid var(--color-borde);
  border-radius: var(--radius); background: var(--color-tarjeta); color: var(--color-tinta);
  font-family: var(--font-numeros); font-size: 18px; letter-spacing: 0.02em; }
input:hover { border-color: var(--color-tenue); }
input:focus-visible { outline: 2px solid var(--color-rojo); outline-offset: 1px; border-color: var(--color-rojo); }
input[aria-invalid="true"] { border-color: var(--color-rojo); }
.error { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none;
  color: var(--color-rojo-presionado); }
.fila { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-md); }
.boton { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 48px;
  padding: 0 var(--space-md); border: 0; border-radius: var(--radius); font-family: var(--font-cuerpo);
  font-size: 17px; font-weight: 700; white-space: nowrap; cursor: pointer; text-decoration: none;
  background: var(--color-negro); color: var(--color-barra-texto);
  transition: transform var(--dur) var(--ease-out), opacity var(--dur) var(--ease-out); }
.boton:hover { opacity: 0.86; }
.boton:active { transform: translateY(1px); }
.boton:focus-visible { outline: 2px solid var(--color-rojo); outline-offset: 2px; }
.boton:disabled, .boton[aria-busy="true"] { opacity: 0.5; cursor: progress; }
.boton.rojo { background: var(--color-rojo); }
.boton.rojo:active { background: var(--color-rojo-presionado); }
.boton.claro { background: var(--color-tarjeta); color: var(--color-tinta); border: 1px solid var(--color-borde); }
.aviso { display: grid; gap: var(--space-xs); padding: var(--space-md); border-left: 4px solid; }
.aviso h2 { margin: 0; font-size: 20px; font-weight: 800; line-height: 1.2; }
.aviso p { margin: 0; font-size: 14px; color: var(--color-suave); overflow-wrap: anywhere; }
.aviso.ok { background: var(--color-exito-suave); border-color: var(--color-exito); }
.aviso.ok h2 { color: var(--color-exito); }
.aviso.no { background: var(--color-rojo-suave); border-color: var(--color-rojo); }
.aviso.no h2 { color: var(--color-rojo-presionado); }
.aviso.espera { background: var(--color-ambar-suave); border-color: var(--color-ambar); }
.aviso.espera h2 { color: var(--color-ambar); }
.pruebas { margin: var(--space-md) 0 0; font-size: 14px; color: var(--color-suave); }
@media (prefers-reduced-motion: reduce) {
  .boton { transition: opacity 100ms linear; } .boton:active { transform: none; } }
"""

# Evita el doble cobro: al enviar, el botón se apaga y dice que está procesando.
SCRIPT = """<script>
document.querySelectorAll("form").forEach(function (f) {
  f.addEventListener("submit", function (e) {
    var b = e.submitter || f.querySelector("button[type=submit]");
    if (b) { b.setAttribute("aria-busy", "true"); b.textContent = "Procesando…";
      setTimeout(function () { b.disabled = true; }, 0); }
  });
});
</script>"""

PRUEBAS = ("Tarjetas de prueba: termina en 2231 = aprobada · 0051 = rechazada · "
           "0010 = verificación del banco. Cualquier vencimiento futuro y CVV.")


def _pagina(s: AzulSesion, contenido: str, status: int = 200) -> HTMLResponse:
    html = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pasarela de pago simulada</title><style>{ESTILO}</style></head>
<body><main>
<section class="tarjeta" aria-labelledby="total">
  <div class="barra"><strong>Pasarela de pago · simulada</strong><span>Comercio: La Casa del Colt</span></div>
  <div class="cuerpo">
    <div><p class="etiqueta" id="total">Total a pagar</p><p class="monto">{_rd(s.monto)}</p>
    <p class="concepto">{escape(s.descripcion)} · {escape(s.pago)}</p></div>
    {contenido}
  </div>
</section>
<p class="pruebas">{PRUEBAS}</p>
</main>{SCRIPT}</body></html>"""
    return HTMLResponse(html, status_code=status)


def _campo(nombre: str, etiqueta: str, valor: str, error: str | None, **attrs: str) -> str:
    extra = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
    err = f'<p class="error" id="{nombre}-error">{escape(error)}</p>' if error else ""
    invalido = f' aria-invalid="true" aria-describedby="{nombre}-error"' if error else ""
    return (f'<label>{etiqueta}<input name="{nombre}" value="{escape(valor)}" required{invalido} {extra}>'
            f"{err}</label>")


def _marca(numero: str) -> str:
    return {"4": "Visa", "5": "Mastercard", "3": "American Express"}.get(numero[:1], "Tarjeta")


def _formulario(s: AzulSesion, valores: dict | None = None, errores: dict | None = None,
                tarjetas: list | None = None) -> str:
    v, e = valores or {}, errores or {}
    guardadas = ""
    if tarjetas:
        opciones = "".join(
            f'<label class="opcion"><input type="radio" name="guardada" value="{t.id}"'
            f'{" checked" if i == 0 else ""}> {escape(t.marca)} •••• {t.ultimos4} · vence {t.vence}</label>'
            for i, t in enumerate(tarjetas))
        guardadas = (f'<fieldset class="campos"><legend>Tus tarjetas guardadas</legend>{opciones}'
                     f'<label class="opcion"><input type="radio" name="guardada" value=""> Otra tarjeta</label>'
                     f'</fieldset>')
    guardar = ('<label class="opcion"><input type="checkbox" name="guardar" value="si"> Guardar esta tarjeta para mis '
               'próximos pagos</label>') if s.cliente else ""
    return f"""<form method="post" action="/pagar/{escape(s.pago)}" novalidate class="campos">
  {guardadas}
  {_campo("tarjeta", "Número de tarjeta", v.get("tarjeta", ""), e.get("tarjeta"),
          inputmode="numeric", autocomplete="cc-number", placeholder="4510 0000 0000 2231")}
  <div class="fila">
    {_campo("vence", "Vence", v.get("vence", ""), e.get("vence"), inputmode="numeric", autocomplete="cc-exp",
            placeholder="MM/AA")}
    {_campo("cvv", "CVV", "", e.get("cvv"), inputmode="numeric", autocomplete="cc-csc", maxlength="4")}
  </div>
  {guardar}
  <button class="boton" type="submit">Pagar {_rd(s.monto)}</button>
</form>"""


def _resultado(s: AzulSesion) -> str:
    if s.estado == "aprobada":
        bloque = (f'<div class="aviso ok" role="status"><h2>Transacción aprobada</h2>'
                  f"<p>Tarjeta terminada en {s.ultimos4} · Autorización {s.autorizacion} · RRN {s.rrn}</p></div>")
        accion = '<button class="boton" type="button" onclick="history.back()">Volver al comercio</button>'
    else:
        bloque = (f'<div class="aviso no" role="alert"><h2>Transacción rechazada</h2>'
                  f"<p>{escape(s.mensaje or '')} · RRN {s.rrn}</p></div>")
        accion = f'<a class="boton rojo" href="/pagar/{escape(s.pago)}?otra=1">Intentar otra tarjeta</a>'
    if not s.avisado:
        accion = (f'<div class="aviso espera" role="alert"><h2>El comercio no recibió el resultado</h2>'
                  f"<p>Avísale de nuevo para que tu pago quede registrado.</p></div>"
                  f'<form method="post" action="/pagar/{escape(s.pago)}/avisar">'
                  f'<button class="boton" type="submit">Avisar al comercio</button></form>')
    return bloque + accion


def _verificacion(s: AzulSesion, error: str | None = None) -> str:
    return f"""<div class="aviso espera" role="status"><h2>Verificación del banco</h2>
<p>Tu banco envió un código de 6 dígitos al teléfono de la tarjeta terminada en {s.ultimos4}.</p></div>
<form method="post" action="/pagar/{escape(s.pago)}/verificar" novalidate class="campos">
  {_campo("codigo", "Código", "", error, inputmode="numeric", autocomplete="one-time-code", maxlength="6")}
  <button class="boton" type="submit" name="accion" value="confirmar">Confirmar</button>
  <button class="boton claro" type="submit" name="accion" value="cancelar">Cancelar</button>
</form>"""


async def _sesion(db, pago: str) -> AzulSesion:
    s = await db.get(AzulSesion, pago)
    if s is None:
        raise HTTPException(404, "Esa página de pago no existe")
    return s


@app.get("/pagar/{pago}", response_class=HTMLResponse)
async def ver(pago: str, db: Db, otra: bool = False):
    s = await _sesion(db, pago)
    if s.estado == "aprobada" or (s.estado == "rechazada" and not otra):
        return _pagina(s, _resultado(s))
    if s.estado == "verificando":
        return _pagina(s, _verificacion(s))
    return _pagina(s, _formulario(s, tarjetas=await _tarjetas(db, s.cliente)))


async def _tarjetas(db, cliente: str | None) -> list:
    if not cliente:
        return []
    return list(await db.scalars(select(AzulTarjeta).where(AzulTarjeta.cliente == cliente)
                                 .order_by(AzulTarjeta.creada)))


@app.get("/tarjetas")
async def tarjetas(cliente: str, db: Db):
    return [{"id": t.id, "marca": t.marca, "ultimos4": t.ultimos4, "vence": t.vence, "titular": t.titular}
            for t in await _tarjetas(db, cliente)]


@app.delete("/tarjetas/{token}", status_code=204)
async def borrar_tarjeta(token: str, cliente: str, db: Db):
    t = await db.get(AzulTarjeta, token)
    if t is None or t.cliente != cliente:
        raise HTTPException(404, "No existe esa tarjeta")
    await db.delete(t)
    await db.commit()


def _errores(tarjeta: str, vence: str, cvv: str) -> dict:
    e = {}
    if not (tarjeta.isdigit() and len(tarjeta) == 16):
        e["tarjeta"] = "Escribe los 16 dígitos de la tarjeta."
    try:
        mes, anio = vence.replace(" ", "").split("/")
        hoy = date.today()
        if not 1 <= int(mes) <= 12 or (2000 + int(anio), int(mes)) < (hoy.year, hoy.month):
            raise ValueError
    except ValueError:
        e["vence"] = "Usa MM/AA y una fecha que no haya pasado."
    if not (cvv.isdigit() and len(cvv) in (3, 4)):
        e["cvv"] = "3 o 4 dígitos."
    return e


@app.post("/pagar/{pago}", response_class=HTMLResponse)
async def cobrar(pago: str, db: Db, tarjeta: Annotated[str, Form()] = "", vence: Annotated[str, Form()] = "",
                 cvv: Annotated[str, Form()] = "", guardada: Annotated[str, Form()] = "",
                 guardar: Annotated[str, Form()] = ""):
    s = await _sesion(db, pago)
    if s.estado in ("aprobada", "verificando"):  # doble envío o pestaña vieja: no se cobra otra vez
        return await ver(pago, db)
    tarjetas = await _tarjetas(db, s.cliente)
    elegida = next((t for t in tarjetas if t.id == guardada), None)
    if elegida:  # con una tarjeta guardada solo se pide el CVV
        if not (cvv.isdigit() and len(cvv) in (3, 4)):
            return _pagina(s, _formulario(s, errores={"cvv": "3 o 4 dígitos."}, tarjetas=tarjetas), 422)
        s.ultimos4, s.por_guardar = elegida.ultimos4, None
    else:
        tarjeta = tarjeta.replace(" ", "").replace("-", "")
        if errores := _errores(tarjeta, vence, cvv):
            return _pagina(s, _formulario(s, {"tarjeta": tarjeta, "vence": vence}, errores, tarjetas), 422)
        s.ultimos4 = tarjeta[-4:]
        s.por_guardar = ({"marca": _marca(tarjeta), "ultimos4": s.ultimos4, "vence": vence.replace(" ", "")}
                         if guardar and s.cliente else None)
    match s.ultimos4:
        case "2231":
            await _cerrar(db, s, "aprobada", "Aprobada")
        case "0051":
            await _cerrar(db, s, "rechazada", "Código 51 · fondos insuficientes")
        case "0010":
            s.estado = "verificando"
            await db.commit()
            return _pagina(s, _verificacion(s))
        case _:
            await _cerrar(db, s, "rechazada", "Código 05 · no autorizada")
    return _pagina(s, _resultado(s))


@app.post("/pagar/{pago}/verificar", response_class=HTMLResponse)
async def verificar(pago: str, db: Db, accion: Annotated[str, Form()] = "confirmar",
                    codigo: Annotated[str, Form()] = ""):
    s = await _sesion(db, pago)
    if s.estado != "verificando":
        return await ver(pago, db)
    if accion == "cancelar":
        await _cerrar(db, s, "rechazada", "Verificación del banco cancelada")
    elif not (codigo.isdigit() and len(codigo) == 6):
        return _pagina(s, _verificacion(s, "Escribe los 6 dígitos del código."), 422)
    else:
        await _cerrar(db, s, "aprobada", "Aprobada con verificación del banco")
    return _pagina(s, _resultado(s))


@app.post("/pagar/{pago}/avisar", response_class=HTMLResponse)
async def reavisar(pago: str, db: Db):
    s = await _sesion(db, pago)
    if s.estado in ("aprobada", "rechazada"):
        await _avisar(s)
        await db.commit()
    return await ver(pago, db)
