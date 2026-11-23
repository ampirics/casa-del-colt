"""Backoffice: pagos por validar, devoluciones, reportes, catálogo de SAP, configuración de pagos y compras
(BO-08, BO-09, BO-10, BO-11, BO-21, BO-22)."""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, select

from lcdc_api import adaptadores, esquemas, eventos, facturacion, notificaciones, pagos, reloj
from lcdc_api import pedidos as pedidos_mod
from lcdc_api.auth import Db, Gerencia, UsuarioLcdc, con_rol
from lcdc_api.exportar import csv_respuesta
from lcdc_api.modelos import (
    TZ,
    Demanda,
    Devolucion,
    Existencia,
    Factura,
    Pago,
    Pedido,
    PedidoLinea,
    Pieza,
    Regla,
    SapOrden,
    Tienda,
    Usuario,
    Vendedor,
)
from lcdc_api.piezas import LISTAS, con_stock, foto_url, por_codigo, resumen
from lcdc_api.rutas.devoluciones import ABIERTAS
from lcdc_api.rutas.tienda import CUENTA_TRANSFERENCIAS

router = APIRouter(prefix="/v1/bo", tags=["backoffice"])
Credito = Annotated[Usuario, Depends(con_rol("lcdc-credito", "lcdc-gerencia", "ampirics-admin"))]
Almacen = Annotated[Usuario, Depends(con_rol("lcdc-almacen", "lcdc-credito", "lcdc-gerencia", "ampirics-admin"))]


# --- Pagos por validar --------------------------------------------------------------------------

async def _pago_bo(db, p: Pago) -> esquemas.PagoBo:
    t = await db.get(Tienda, p.tienda_id)
    quien = await db.get(Usuario, p.usuario)
    hoy = reloj.hoy()
    facturas = [esquemas.FacturaAAplicar(numero=f.numero, dias=(hoy - f.fecha).days, saldo=f.saldo)
                for f in await db.scalars(select(Factura).where(Factura.numero.in_(p.facturas))
                                          .order_by(Factura.fecha))]
    return esquemas.PagoBo(**pagos.a_esquema(p).model_dump(), tienda=t.nombre,
                           enviado_por=(quien.nombre or quien.usuario) if quien else p.usuario,
                           comprobante_url=p.comprobante_url,
                           saldo_facturas=sum(f.saldo for f in facturas), facturas_detalle=facturas)


@router.get("/pagos", response_model=list[esquemas.PagoBo])
async def pagos_bo(_: Credito, db: Db,
                   estado: Literal["iniciado", "aprobado", "rechazado", "por_validar"] = "por_validar"):
    return [await _pago_bo(db, p) for p in await db.scalars(select(Pago).where(Pago.estado == estado)
                                                             .order_by(Pago.creado))]


class DecisionPago(BaseModel):
    estado: Literal["aprobado", "rechazado"]
    motivo: str | None = None


@router.post("/pagos/{id}/estado", response_model=esquemas.PagoBo)
async def validar_pago(id: str, datos: DecisionPago, u: Credito, db: Db):
    numero = int(id.removeprefix("PG-")) if id.startswith("PG-") and id[3:].isdigit() else 0
    p = await db.get(Pago, numero)
    if p is None:
        raise HTTPException(404, "No existe ese pago")
    if p.estado != "por_validar":
        raise HTTPException(409, "Ese pago no espera validación")
    p.estado = datos.estado
    p.detalle = (p.detalle or "") + (f" · Rechazado: {datos.motivo}" if datos.motivo and datos.estado == "rechazado"
                                     else f" · Validado por {u.nombre or u.usuario}")
    if datos.estado == "aprobado":
        await pagos.aplicar(db, p)
        await pagos.enviar_a_sap(db, p)
    notificaciones.avisar(db, p.tienda_id, f"pago_{datos.estado}", f"Transferencia {p.id} {datos.estado}",
                          f"RD$ {p.monto:,.2f}" + (f": {datos.motivo}" if datos.motivo else "."), ("pago", p.id))
    eventos.registrar(db, "pago", f"Transferencia {p.id} por RD$ {p.monto:,.2f} {datos.estado} por "
                      f"{u.nombre or u.usuario}", destacado=datos.estado == "aprobado")
    await db.commit()
    return await _pago_bo(db, p)


@router.get("/config/pagos", response_model=esquemas.ConfigPagos)
async def config_pagos(_: Gerencia, db: Db):
    ultima = await db.scalar(select(func.max(Pago.creado)).where(Pago.metodo == "tarjeta", Pago.estado == "aprobado"))
    azul, _ms = await adaptadores.responde(f"{adaptadores.get_settings().AZUL_URL}/salud")
    reglas = {r.clave: r.valor for r in await db.scalars(select(Regla).where(Regla.clave.like("pasarela_%")))}
    return esquemas.ConfigPagos(
        pasarelas=[
            esquemas.Pasarela(clave="pasarela_azul", nombre="Azul", activa=reglas["pasarela_azul"] == "on",
                              modo="prueba (simulada)", estado="conectada" if azul == "ok" else "sin respuesta",
                              ultima_transaccion=ultima.astimezone(TZ) if ultima else None),
            esquemas.Pasarela(clave="pasarela_cardnet", nombre="CardNet", activa=reglas["pasarela_cardnet"] == "on",
                              modo="sin credenciales", estado="sin configurar", ultima_transaccion=None),
        ],
        transferencias=True, cuenta=esquemas.DatosTransferencia(**CUENTA_TRANSFERENCIAS))


class Horario(BaseModel):
    dias: list[int] = Field(min_length=1, description="0 = lunes … 6 = domingo")
    abre: int = Field(ge=0, le=23)
    cierra: int = Field(ge=1, le=24)

    @model_validator(mode="after")
    def _orden(self):
        if self.abre >= self.cierra or not set(self.dias) <= set(range(7)):
            raise ValueError("Días entre 0 y 6, y abre antes de cerrar")
        self.dias = sorted(set(self.dias))
        return self


@router.get("/config/horario", response_model=esquemas.Horario)
async def ver_horario(_: UsuarioLcdc):
    return esquemas.Horario(**pedidos_mod.horario())


@router.put("/config/horario", response_model=esquemas.Horario)
async def cambiar_horario(datos: Horario, u: Gerencia, db: Db):
    """Lo que entra fuera de este horario se marca "fuera de horario"."""
    (await reloj.estado(db)).horario = datos.model_dump()
    pedidos_mod.fijar_horario(datos.model_dump())
    eventos.registrar(db, "regla", f"{u.nombre or u.usuario} cambió el horario: {datos.abre}:00 a "
                      f"{datos.cierra}:00", destacado=True)
    await db.commit()
    return esquemas.Horario(**datos.model_dump())


# --- Devoluciones -------------------------------------------------------------------------------

async def _devolucion_bo(db, d: Devolucion) -> esquemas.DevolucionBo:
    t = await db.get(Tienda, d.tienda_id)
    f = await db.get(Factura, d.factura)
    linea = await db.scalar(select(PedidoLinea).where(PedidoLinea.pedido == f.pedido, PedidoLinea.codigo == d.codigo))
    piezas = await por_codigo(db, [d.codigo])
    subtotal = linea.precio * d.cantidad
    itbis = (subtotal * Decimal("0.18")).quantize(Decimal("0.01"))
    return esquemas.DevolucionBo(
        id=d.id, factura=d.factura, codigo=d.codigo, cantidad=d.cantidad, motivo=d.motivo, estado=d.estado,
        nota_credito=d.nota_credito, tienda=t.nombre, fecha=d.creada.astimezone(TZ), fecha_factura=f.fecha,
        pieza=resumen(*piezas[d.codigo]), cantidad_facturada=linea.cantidad, foto_url=d.foto_url,
        nota_preview=esquemas.NotaPreview(subtotal=subtotal, itbis=itbis, total=subtotal + itbis, factura=f.numero))


@router.get("/devoluciones", response_model=list[esquemas.DevolucionBo])
async def devoluciones(_: Almacen, db: Db, estado: Literal["abiertas", "recibida", "en_revision", "nota_emitida",
                                                           "rechazada"] = "abiertas"):
    filtro = Devolucion.estado.in_(ABIERTAS) if estado == "abiertas" else Devolucion.estado == estado
    return [await _devolucion_bo(db, d) for d in await db.scalars(select(Devolucion).where(filtro)
                                                                   .order_by(Devolucion.creada))]


class DecisionDevolucion(BaseModel):
    decision: Literal["en_revision", "nota_credito", "rechazar"]
    motivo: str | None = None


@router.post("/devoluciones/{id}/estado", response_model=esquemas.DevolucionBo)
async def decidir_devolucion(id: str, datos: DecisionDevolucion, u: Almacen, db: Db):
    numero = int(id.removeprefix("D-")) if id.startswith("D-") and id[2:].isdigit() else 0
    d = await db.get(Devolucion, numero)
    if d is None:
        raise HTTPException(404, "No existe esa devolución")
    if d.estado not in ABIERTAS:
        raise HTTPException(409, "Esa devolución ya se resolvió")
    quien = u.nombre or u.usuario
    if datos.decision == "en_revision":
        d.estado = "en_revision"
        eventos.registrar(db, "devolucion", f"{quien} revisa la devolución {d.id}")
    elif datos.decision == "rechazar":
        d.estado = "rechazada"
        notificaciones.avisar(db, d.tienda_id, "devolucion_rechazada", f"Devolución {d.id} rechazada",
                              datos.motivo or "El Colt no aceptó la devolución.", ("devolucion", d.id))
        eventos.registrar(db, "devolucion", f"{quien} rechazó la devolución {d.id}"
                          + (f": {datos.motivo}" if datos.motivo else ""))
    else:
        nc = await facturacion.nota_por_devolucion(db, d)
        eventos.registrar(db, "devolucion", f"{quien} aceptó la devolución {d.id}: nota de crédito {nc.numero}",
                          destacado=True)
        await db.commit()
        await facturacion.avisar(db, nc)
    await db.commit()
    return await _devolucion_bo(db, d)


# --- Demanda: enviar a compras ------------------------------------------------------------------

@router.post("/demanda-no-atendida/enviar-a-compras", response_model=esquemas.Hecho)
async def enviar_a_compras(u: UsuarioLcdc, db: Db):
    desde = reloj.ahora() - timedelta(days=30)
    filas = (await db.execute(select(Demanda.descripcion, Demanda.en_catalogo, func.count())
                              .where(Demanda.fecha >= desde).group_by(Demanda.descripcion, Demanda.en_catalogo)
                              .order_by(func.count().desc()))).all()
    if not filas:
        return esquemas.Hecho(ok=False, mensaje="No hay demanda no atendida en los últimos 30 días")
    texto = "Lo que pidieron las tiendas y no tuvimos (últimos 30 días):\n\n" + "\n".join(
        f"- {d}: {n} veces ({'sin existencia' if c else 'no está en el catálogo'})" for d, c, n in filas)
    await adaptadores.enviar_correo(["compras@lcdc.demo"], "Demanda no atendida · últimos 30 días", texto)
    eventos.registrar(db, "correo", f"{u.nombre or u.usuario} envió la demanda no atendida a compras "
                                    f"({len(filas)} piezas)")
    await db.commit()
    return esquemas.Hecho(ok=True, mensaje=f"Enviado a compras: {len(filas)} piezas")


# --- Reportes -----------------------------------------------------------------------------------

@router.get("/reportes", response_model=esquemas.Reportes)
async def reportes(_: Gerencia, db: Db, periodo: Literal["mes", "trimestre"] = "mes",
                   formato: Literal["json", "csv"] = "json"):
    desde = reloj.ahora() - timedelta(days=30 if periodo == "mes" else 90)
    pedidos = list(await db.scalars(select(Pedido).where(Pedido.recibido >= desde, Pedido.estado != "rechazado")))
    numeros = [p.numero for p in pedidos]
    por_pieza: dict[str, list] = defaultdict(lambda: [Decimal(0), 0])
    for linea in await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido.in_(numeros))):
        por_pieza[linea.codigo][0] += linea.precio * linea.cantidad
        por_pieza[linea.codigo][1] += linea.cantidad
    top = sorted(por_pieza.items(), key=lambda x: -x[1][0])[:10]
    nombres = dict((await db.execute(select(Pieza.codigo, Pieza.nombre).where(Pieza.codigo.in_([c for c, _ in top]))))
                   .all())
    tiendas = {t.id: t for t in await db.scalars(select(Tienda))}
    por_tienda: dict[str, list] = defaultdict(lambda: [0, Decimal(0), defaultdict(int)])
    por_hora: dict[int, list] = defaultdict(lambda: [0, 0])
    for p in pedidos:
        por_tienda[p.tienda_id][0] += 1
        por_tienda[p.tienda_id][1] += p.total
        por_tienda[p.tienda_id][2][p.canal] += 1
        hora = p.recibido.astimezone(TZ).hour
        por_hora[hora][0] += 1
        por_hora[hora][1] += p.fuera_de_horario
    dias = 30 if periodo == "mes" else 90
    ultimo = dict((await db.execute(select(Pedido.tienda_id, func.max(Pedido.recibido))
                                    .where(Pedido.estado != "rechazado").group_by(Pedido.tienda_id))).all())
    inactivos = []
    for tid, fecha in ultimo.items():
        hace = (reloj.ahora() - fecha).days
        if hace > 25:
            t = tiendas[tid]
            v = await db.get(Vendedor, t.vendedor)
            al_mes = await db.scalar(select(func.count()).where(Pedido.tienda_id == tid, Pedido.estado != "rechazado",
                                                                Pedido.recibido >= reloj.ahora() - timedelta(days=90)))
            inactivos.append(esquemas.Inactivo(cliente=t.nombre, ultimo_pedido=fecha.astimezone(TZ), dias=hace,
                                               promedio_mes=round(al_mes / 3, 1), vendedor=v.nombre))
    total = len(pedidos)
    if formato == "csv":  # lo que más se pide en Excel: los productos más vendidos
        return csv_respuesta(f"top-productos-{periodo}", ["Código", "Pieza", "Unidades", "Monto"],
                             [[c, nombres.get(c, c), n, f"{m:.2f}"] for c, (m, n) in top])
    return esquemas.Reportes(
        periodo=periodo,
        top_productos=[esquemas.TopProducto(codigo=c, nombre=nombres.get(c, c), monto=m, unidades=n)
                       for c, (m, n) in top],
        top_clientes=[esquemas.TopCliente(cliente=tiendas[tid].nombre, pedidos=n, venta=v,
                                          canal=max(canales, key=canales.get))
                      for tid, (n, v, canales) in sorted(por_tienda.items(), key=lambda x: -x[1][1])],
        pedidos_por_hora=[esquemas.PorHora(hora=h, promedio=round(n / dias, 2), fuera_de_horario=f)
                          for h, (n, f) in sorted(por_hora.items())],
        pct_fuera_de_horario=round(100 * sum(p.fuera_de_horario for p in pedidos) / total, 1) if total else 0,
        clientes_inactivos=sorted(inactivos, key=lambda x: -x.dias))


# --- Catálogo de SAP (solo lectura) -------------------------------------------------------------

async def _comprometido(db, codigos: list[str]) -> dict[str, int]:
    """Lo que piden pedidos abiertos que todavía no salen del almacén."""
    filas = (await db.execute(select(PedidoLinea.codigo, func.sum(PedidoLinea.cantidad))
                              .join(Pedido, Pedido.numero == PedidoLinea.pedido)
                              .where(PedidoLinea.codigo.in_(codigos),
                                     Pedido.estado.in_(("recibido", "en_espera_de_credito", "aprobado",
                                                        "en_preparacion")))
                              .group_by(PedidoLinea.codigo))).all()
    return dict(filas)


def _vehiculo(p: Pieza) -> str | None:
    return f"{p.veh_marca} {p.veh_modelo} {p.anio_desde}-{p.anio_hasta}" if p.veh_marca else None


@router.get("/catalogo/piezas", response_model=esquemas.CatalogoSap)
async def catalogo_sap(_: UsuarioLcdc, db: Db, q: str | None = None, pagina: int = 1):
    stmt = con_stock()
    if q:
        patron = f"%{q.strip()}%"
        stmt = stmt.where(Pieza.codigo.ilike(patron) | Pieza.referencia.ilike(patron) | Pieza.nombre.ilike(patron))
    total = await db.scalar(select(func.count()).select_from(stmt.subquery()))
    filas = (await db.execute(stmt.order_by(Pieza.codigo).offset((max(pagina, 1) - 1) * 50).limit(50))).all()
    ultima = await db.scalar(select(func.max(SapOrden.fecha)))
    return esquemas.CatalogoSap(
        total=total, sincronizado=(ultima or reloj.ahora()).astimezone(TZ),
        items=[esquemas.ArticuloSap(codigo=p.codigo, nombre=p.nombre, marca=p.marca, referencia=p.referencia,
                                    vehiculo=_vehiculo(p), existencia=n, foto=foto_url(p.fotos[0]) if p.fotos else None)
               for p, n in filas])


@router.get("/catalogo/piezas/{codigo}", response_model=esquemas.ArticuloSapDetalle)
async def articulo_sap(codigo: str, _: UsuarioLcdc, db: Db):
    p = await db.get(Pieza, codigo)
    if p is None:
        raise HTTPException(404, "No existe")
    comprometido = (await _comprometido(db, [codigo])).get(codigo, 0)
    almacenes = []
    for e in await db.scalars(select(Existencia).where(Existencia.codigo == codigo).order_by(Existencia.almacen)):
        compr = min(comprometido, e.cantidad) if e.almacen == "Duarte" else 0
        almacenes.append(esquemas.AlmacenSap(almacen=e.almacen, en_stock=e.cantidad, comprometido=compr,
                                             disponible=e.cantidad - compr))
    return esquemas.ArticuloSapDetalle(
        codigo=p.codigo, nombre=p.nombre, marca=p.marca, referencia=p.referencia, vehiculo=_vehiculo(p),
        grupo=p.categoria, existencia=sum(a.en_stock for a in almacenes),
        foto=foto_url(p.fotos[0]) if p.fotos else None, almacenes=almacenes,
        precios=[esquemas.PrecioLista(lista=n, precio=(p.precio * f).quantize(Decimal("0.01")))
                 for n, f in LISTAS.items()])
