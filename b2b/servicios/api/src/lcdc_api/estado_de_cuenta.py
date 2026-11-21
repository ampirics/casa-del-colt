"""Estado de cuenta mensual: movimientos del mes, su PDF con enlace firmado y el correo de cada mes."""

import hashlib
import hmac
from datetime import date, timedelta
from decimal import Decimal

from fpdf import FPDF
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import adaptadores, esquemas, eventos, reloj
from lcdc_api.config import get_settings
from lcdc_api.credito import usado
from lcdc_api.modelos import Factura, Pago, Tienda, Usuario

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
         "noviembre", "diciembre"]


def _rango(mes: str | None) -> tuple[str, date, date]:
    hoy = reloj.hoy()
    anio, m = (int(x) for x in mes.split("-")) if mes else (hoy.year, hoy.month)
    desde = date(anio, m, 1)
    hasta = (desde + timedelta(days=32)).replace(day=1)
    return f"{anio:04d}-{m:02d}", desde, hasta


def _firma(tienda: str, mes: str) -> str:
    secreto = get_settings().SECRETO_SESION.encode()
    return hmac.new(secreto, f"estado:{tienda}:{mes}".encode(), hashlib.sha256).hexdigest()[:32]


def firma_valida(tienda: str, mes: str, firma: str) -> bool:
    return hmac.compare_digest(firma, _firma(tienda, mes))


def url(tienda: str, mes: str) -> str:
    return f"{get_settings().API_URL}/v1/estados/{tienda}/{mes}.pdf?firma={_firma(tienda, mes)}"


async def del_mes(db: AsyncSession, t: Tienda, mes: str | None) -> esquemas.EstadoDeCuenta:
    mes, desde, hasta = _rango(mes)
    movs = []
    for f in await db.scalars(select(Factura).where(Factura.tienda_id == t.id, Factura.fecha >= desde,
                                                    Factura.fecha < hasta)):
        es_nota = f.tipo == "nota_credito"
        movs.append(esquemas.Movimiento(fecha=f.fecha, tipo=f.tipo, documento=f.numero,
                                        debito=0 if es_nota else f.monto, credito=f.monto if es_nota else 0))
    for p in await db.scalars(select(Pago).where(Pago.tienda_id == t.id, Pago.estado == "aprobado")):
        fecha = p.creado.date()
        if desde <= fecha < hasta:
            movs.append(esquemas.Movimiento(fecha=fecha, tipo="pago", documento=p.id, debito=0, credito=p.monto))
    movs.sort(key=lambda m: (m.fecha, m.documento))
    return esquemas.EstadoDeCuenta(
        tienda=t.nombre, mes=mes, nombre_mes=f"{MESES[desde.month - 1]} {desde.year}", movimientos=movs,
        total_debitos=sum(Decimal(str(m.debito)) for m in movs), total_creditos=sum(Decimal(str(m.credito))
                                                                                     for m in movs),
        saldo_actual=await usado(db, t), pdf=url(t.id, mes))


async def pdf(db: AsyncSession, t: Tienda, mes: str) -> bytes:
    e = await del_mes(db, t, mes)
    doc = FPDF(format="Letter")
    doc.add_page()
    doc.set_font("helvetica", "B", 18)
    doc.cell(0, 9, "La Casa del Colt", new_x="LMARGIN", new_y="NEXT")
    doc.set_font("helvetica", "", 9)
    doc.cell(0, 5, "LCDC Autopartes · Documento de la demo, sin valor fiscal", new_x="LMARGIN", new_y="NEXT")
    doc.ln(5)
    doc.set_font("helvetica", "B", 14)
    doc.cell(0, 8, f"Estado de cuenta · {e.nombre_mes}", new_x="LMARGIN", new_y="NEXT")
    doc.set_font("helvetica", "", 10)
    doc.cell(0, 6, f"Cliente: {t.nombre} · {t.codigo_sap} · Límite RD$ {t.limite:,.2f}", new_x="LMARGIN", new_y="NEXT")
    doc.ln(3)
    doc.set_font("helvetica", "B", 9)
    for ancho, texto in ((28, "Fecha"), (34, "Tipo"), (40, "Documento"), (35, "Débito"), (35, "Crédito")):
        doc.cell(ancho, 7, texto, border="B")
    doc.ln()
    doc.set_font("helvetica", "", 9)
    for m in e.movimientos:
        doc.cell(28, 6, f"{m.fecha:%d/%m/%Y}")
        doc.cell(34, 6, {"factura": "Factura", "nota_credito": "Nota de crédito", "pago": "Pago"}[m.tipo])
        doc.cell(40, 6, m.documento)
        doc.cell(35, 6, f"{m.debito:,.2f}" if m.debito else "", align="R")
        doc.cell(35, 6, f"{m.credito:,.2f}" if m.credito else "", align="R", new_x="LMARGIN", new_y="NEXT")
    if not e.movimientos:
        doc.cell(0, 6, "Sin movimientos este mes.", new_x="LMARGIN", new_y="NEXT")
    doc.ln(3)
    doc.set_font("helvetica", "B", 11)
    doc.cell(137, 8, "Saldo de la cuenta hoy", align="R")
    doc.cell(35, 8, f"RD$ {e.saldo_actual:,.2f}", align="R", new_x="LMARGIN", new_y="NEXT")
    return bytes(doc.output())


async def enviar(db: AsyncSession, t: Tienda, mes: str | None = None) -> bool:
    e = await del_mes(db, t, mes)
    para = list(await db.scalars(select(Usuario.usuario).where(Usuario.tienda_id == t.id,
                                                                Usuario.rol == "tienda-dueno")))
    if not para:
        return False
    texto = (f"Hola, {t.nombre}:\n\nTe enviamos tu estado de cuenta de {e.nombre_mes}. Tu saldo hoy es "
             f"RD$ {e.saldo_actual:,.2f}.\n\nPuedes verlo aquí: {e.pdf}\n\nLa Casa del Colt")
    salio = await adaptadores.enviar_correo(para, f"Estado de cuenta de {e.nombre_mes} · La Casa del Colt", texto,
                                            [(f"estado-{t.id}-{e.mes}.pdf", await pdf(db, t, e.mes))])
    if salio:
        eventos.registrar(db, "correo", f"Estado de cuenta de {e.nombre_mes} enviado a {', '.join(para)}")
        await db.commit()
    return salio
