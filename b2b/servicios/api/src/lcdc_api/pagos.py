"""Pagos a facturas: tarjeta por la página de Azul o transferencia con comprobante."""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import adaptadores, esquemas, eventos, notificaciones
from lcdc_api.config import get_settings
from lcdc_api.credito import tiene_atrasadas
from lcdc_api.modelos import TZ, Factura, Pago, Regla, Tienda, Usuario
from lcdc_api.pedidos import ErrorPedido, ahora

TOLERANCIA = Decimal("0.005")


async def crear(db: AsyncSession, u: Usuario, metodo: str, monto: Decimal, numeros: list[str],
                comprobante_url: str | None) -> Pago:
    """Crea el pago sin hacer commit. Con tarjeta abre la página de pago en Azul."""
    if not numeros:
        raise ErrorPedido(422, "Elige al menos una factura")
    facturas = {f.numero: f for f in await db.scalars(select(Factura).where(
        Factura.tienda_id == u.tienda_id, Factura.tipo == "factura", Factura.numero.in_(numeros)))}
    if faltan := [n for n in numeros if n not in facturas]:
        raise ErrorPedido(404, f"No existe la factura {faltan[0]}")
    if pagadas := [n for n in numeros if facturas[n].saldo <= 0]:
        raise ErrorPedido(409, f"La factura {pagadas[0]} ya está pagada")
    pendiente = sum(f.saldo for f in facturas.values())
    if monto <= 0 or monto > pendiente + TOLERANCIA:
        raise ErrorPedido(422, f"El monto tiene que estar entre RD$ 0.01 y RD$ {pendiente:,.2f}")

    if metodo == "tarjeta":
        if (await db.get(Regla, "pasarela_azul")).valor != "on":
            raise ErrorPedido(409, "El pago con tarjeta está apagado")
        estado = "iniciado"
    else:
        if not comprobante_url:
            raise ErrorPedido(422, "Falta la foto del comprobante de la transferencia")
        estado = "por_validar"

    p = Pago(tienda_id=u.tienda_id, usuario=u.usuario, metodo=metodo, monto=monto, estado=estado,
             facturas=numeros, comprobante_url=comprobante_url, creado=ahora())
    db.add(p)
    await db.flush()
    if metodo == "tarjeta":
        try:
            await adaptadores.abrir_pagina_de_pago(p.id, monto, "Facturas " + ", ".join(numeros))
        except adaptadores.PasarelaNoDisponible as e:
            raise ErrorPedido(502, str(e)) from e
    return p


async def aplicar(db: AsyncSession, p: Pago) -> None:
    """Pago aprobado: baja el saldo de las facturas elegidas, la más vieja primero, y desbloquea la tienda
    si ya no le quedan facturas atrasadas."""
    resto = p.monto
    facturas = await db.scalars(select(Factura).where(Factura.tienda_id == p.tienda_id,
                                                      Factura.numero.in_(p.facturas))
                                .order_by(Factura.fecha, Factura.numero))
    for f in facturas:
        abono = min(f.saldo, resto)
        f.saldo -= abono
        resto -= abono
    await db.flush()
    t = await db.get(Tienda, p.tienda_id)
    if t.bloqueada and not await tiene_atrasadas(db, t):
        t.bloqueada = False


async def resultado_de_azul(db: AsyncSession, id_pago: str, resultado: str, autorizacion: str | None,
                            detalle: str | None) -> Pago | None:
    """Aviso de Azul. Un pago aprobado ya no cambia; uno rechazado puede aprobarse con otra tarjeta."""
    numero = int(id_pago.removeprefix("PG-")) if id_pago.startswith("PG-") else None
    p = await db.get(Pago, numero) if numero else None
    if p is None or p.metodo != "tarjeta":
        return None
    if p.estado == "aprobado":
        return p
    p.estado, p.autorizacion, p.detalle = resultado, autorizacion, detalle
    if resultado == "aprobado":
        await aplicar(db, p)
    notificaciones.avisar(db, p.tienda_id, f"pago_{resultado}", f"Pago {p.id} {resultado}",
                          f"RD$ {p.monto:,.2f} a {', '.join(p.facturas)}" + (f": {detalle}" if resultado == "rechazado"
                                                                          and detalle else "."), ("pago", p.id))
    eventos.registrar(db, "pago", f"Pago {p.id} con tarjeta por RD$ {p.monto:,.2f}: {resultado}"
                      + (f" ({detalle})" if resultado == "rechazado" and detalle else ""),
                      destacado=resultado == "aprobado")
    return p


def a_esquema(p: Pago) -> esquemas.Pago:
    pagina = f"{get_settings().AZUL_URL_PUBLICA}/pagar/{p.id}" if p.metodo == "tarjeta" else None
    return esquemas.Pago(id=p.id, metodo=p.metodo, monto=p.monto, estado=p.estado, pagina_de_pago=pagina,
                         facturas=p.facturas, fecha=p.creado.astimezone(TZ), autorizacion=p.autorizacion,
                         detalle=p.detalle)
