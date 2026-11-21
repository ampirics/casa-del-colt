"""Facturas y notas de crédito que SAP emite en la demo, su PDF y el aviso por correo a la tienda."""

import hashlib
import hmac
from datetime import datetime, timedelta
from decimal import Decimal

from fpdf import FPDF
from sqlalchemy import Integer, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import adaptadores, eventos, notificaciones, reloj
from lcdc_api.config import get_settings
from lcdc_api.modelos import Factura, Pedido, PedidoLinea, Pieza, Tienda, Usuario

CENTAVO = Decimal("0.01")


def ahora() -> datetime:
    return reloj.ahora()


async def _siguiente_numero(db: AsyncSession, prefijo: str) -> str:
    """Facturas y notas comparten la numeración, como en la siembra."""
    ultimo = await db.scalar(select(func.max(func.split_part(Factura.numero, "-", 2).cast(Integer))))
    return f"{prefijo}-{(ultimo or 0) + 1:07d}"


async def facturar_pedido(db: AsyncSession, p: Pedido) -> Factura:
    t = await db.get(Tienda, p.tienda_id)
    hoy = ahora().date()
    f = Factura(numero=await _siguiente_numero(db, "F"), tienda_id=t.id, tipo="factura", fecha=hoy,
                vence=hoy + timedelta(days=t.plazo_dias), monto=p.total, saldo=p.total, pedido=p.numero)
    db.add(f)
    p.factura = f.numero
    notificaciones.avisar(db, t.id, "factura_generada", f"Factura {f.numero}",
                          f"Por {_rd(p.total)} del pedido {p.id}; vence el {f.vence:%d/%m/%Y}.", ("factura", f.numero))
    eventos.registrar(db, "sap", f"SAP facturó {p.id} con {f.numero} por {_rd(p.total)}")
    return f


async def nota_de_credito(db: AsyncSession, f: Factura, monto: Decimal) -> Factura:
    """Nota aplicada a la factura: le baja el saldo."""
    hoy = ahora().date()
    nc = Factura(numero=await _siguiente_numero(db, "NC"), tienda_id=f.tienda_id, tipo="nota_credito",
                 fecha=hoy, vence=hoy, monto=monto, saldo=Decimal(0), pedido=f.pedido)
    db.add(nc)
    f.saldo = max(Decimal(0), f.saldo - monto)
    notificaciones.avisar(db, f.tienda_id, "nota_credito", f"Nota de crédito {nc.numero}",
                          f"Por {_rd(monto)}, aplicada a la factura {f.numero}.", ("factura", nc.numero))
    return nc


def _firma(numero: str) -> str:
    secreto = get_settings().SECRETO_SESION.encode()
    return hmac.new(secreto, f"pdf:{numero}".encode(), hashlib.sha256).hexdigest()[:32]


def url_pdf(numero: str) -> str:
    """Enlace firmado: se abre sin sesión (correo, visor del teléfono) y no se puede adivinar."""
    return f"{get_settings().API_URL}/v1/facturas/{numero}.pdf?firma={_firma(numero)}"


def firma_valida(numero: str, firma: str) -> bool:
    return hmac.compare_digest(firma, _firma(numero))


def _rd(monto: Decimal) -> str:
    return f"RD$ {monto:,.2f}"


async def pdf(db: AsyncSession, f: Factura) -> bytes:
    t = await db.get(Tienda, f.tienda_id)
    filas: list[tuple[str, str, int, Decimal]] = []
    if f.pedido:
        res = await db.execute(select(PedidoLinea, Pieza.nombre).join(Pieza, Pieza.codigo == PedidoLinea.codigo)
                               .where(PedidoLinea.pedido == f.pedido).order_by(PedidoLinea.codigo))
        filas = [(x.codigo, nombre, x.cantidad, x.precio) for x, nombre in res.all()]

    doc = FPDF(format="Letter")
    doc.set_auto_page_break(True, margin=18)
    doc.add_page()
    doc.set_font("helvetica", "B", 18)
    doc.cell(0, 9, "La Casa del Colt", new_x="LMARGIN", new_y="NEXT")
    doc.set_font("helvetica", "", 9)
    doc.cell(0, 5, "LCDC Autopartes · Documento de la demo, sin valor fiscal", new_x="LMARGIN", new_y="NEXT")
    doc.ln(6)
    titulo = "Factura" if f.tipo == "factura" else "Nota de crédito"
    doc.set_font("helvetica", "B", 14)
    doc.cell(0, 8, f"{titulo} {f.numero}", new_x="LMARGIN", new_y="NEXT")
    doc.set_font("helvetica", "", 10)
    doc.cell(0, 6, f"Cliente: {t.nombre} ({t.ciudad})", new_x="LMARGIN", new_y="NEXT")
    doc.cell(0, 6, f"Fecha: {f.fecha:%d/%m/%Y}" + (f"   Vence: {f.vence:%d/%m/%Y}" if f.tipo == "factura" else ""),
             new_x="LMARGIN", new_y="NEXT")
    if f.pedido:
        p = await db.get(Pedido, f.pedido)
        doc.cell(0, 6, f"Pedido: {p.id}   Orden de venta SAP: {p.orden_sap or '-'}", new_x="LMARGIN", new_y="NEXT")
    doc.ln(4)

    if filas and f.tipo == "factura":
        doc.set_font("helvetica", "B", 9)
        for ancho, texto in ((28, "Código"), (96, "Descripción"), (18, "Cant."), (30, "Precio")):
            doc.cell(ancho, 7, texto, border="B")
        doc.ln()
        doc.set_font("helvetica", "", 9)
        subtotal = Decimal(0)
        for codigo, nombre, cantidad, precio in filas:
            subtotal += precio * cantidad
            doc.cell(28, 6, codigo)
            doc.cell(96, 6, nombre[:58])
            doc.cell(18, 6, str(cantidad), align="R")
            doc.cell(30, 6, _rd(precio), align="R", new_x="LMARGIN", new_y="NEXT")
        itbis = (subtotal * Decimal("0.18")).quantize(CENTAVO)
        doc.ln(2)
        for etiqueta, valor in (("Subtotal", subtotal), ("ITBIS 18 %", itbis)):
            doc.cell(142, 6, etiqueta, align="R")
            doc.cell(30, 6, _rd(valor), align="R", new_x="LMARGIN", new_y="NEXT")
    else:
        doc.set_font("helvetica", "", 10)
        detalle = "Mercancía según orden de venta" if f.tipo == "factura" else "Crédito aplicado a la factura"
        doc.cell(0, 6, detalle, new_x="LMARGIN", new_y="NEXT")

    doc.set_font("helvetica", "B", 11)
    doc.cell(142, 8, "Total", align="R")
    doc.cell(30, 8, _rd(f.monto), align="R", new_x="LMARGIN", new_y="NEXT")
    if f.tipo == "factura":
        doc.set_font("helvetica", "", 10)
        doc.cell(142, 6, "Saldo pendiente", align="R")
        doc.cell(30, 6, _rd(f.saldo), align="R", new_x="LMARGIN", new_y="NEXT")
    return bytes(doc.output())


async def avisar(db: AsyncSession, f: Factura) -> bool:
    """Correo al dueño de la tienda con el PDF adjunto."""
    t = await db.get(Tienda, f.tienda_id)
    para = list(await db.scalars(select(Usuario.usuario).where(Usuario.tienda_id == t.id,
                                                                Usuario.rol == "tienda-dueno")))
    if not para:
        return False
    if f.tipo == "factura":
        asunto = f"Factura {f.numero} de La Casa del Colt"
        texto = (f"Hola, {t.nombre}:\n\nTe enviamos la factura {f.numero} por {_rd(f.monto)}, "
                 f"con vencimiento el {f.vence:%d/%m/%Y}.\n\nPuedes verla aquí: {url_pdf(f.numero)}\n\n"
                 "La Casa del Colt")
    else:
        asunto = f"Nota de crédito {f.numero} de La Casa del Colt"
        texto = (f"Hola, {t.nombre}:\n\nEmitimos la nota de crédito {f.numero} por {_rd(f.monto)}, "
                 f"aplicada a tu cuenta.\n\nPuedes verla aquí: {url_pdf(f.numero)}\n\nLa Casa del Colt")
    salio = await adaptadores.enviar_correo(para, asunto, texto, [(f"{f.numero}.pdf", await pdf(db, f))])
    if salio:
        eventos.registrar(db, "correo", f"{asunto} enviada a {', '.join(para)}")
        await db.commit()
    return salio


async def nota_por_devolucion(db: AsyncSession, d) -> Factura:
    """Nota de crédito por una devolución aceptada: cantidad × precio facturado + ITBIS, aplicada a su factura."""
    f = await db.get(Factura, d.factura)
    precio = await db.scalar(select(PedidoLinea.precio).where(PedidoLinea.pedido == f.pedido,
                                                              PedidoLinea.codigo == d.codigo))
    subtotal = precio * d.cantidad
    monto = subtotal + (subtotal * Decimal("0.18")).quantize(CENTAVO)
    nc = await nota_de_credito(db, f, monto)
    d.estado, d.nota_credito = "nota_emitida", nc.numero
    return nc
