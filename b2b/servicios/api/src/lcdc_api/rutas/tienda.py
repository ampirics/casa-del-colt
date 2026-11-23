"""Lo que la tienda usa además del pedido: inicio, repetir, carrito en bloque, avisos, archivos, estado de cuenta,
pagos, opciones de entrega y "avisar a mi vendedor" (MOV-06, 10, 14, 15, 16, 17b, 18, 20, 25; WEB-03, 08, 11, 12).

Va antes que las rutas con {id} del mismo prefijo: /v1/pedidos/opciones y /v1/pagos/datos-transferencia.
"""

import secrets
from datetime import timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select, update

from lcdc_api import adaptadores, demanda, esquemas, estado_de_cuenta, eventos, historial, pedidos, registro, reloj
from lcdc_api.auth import Db, DuenoTienda, UsuarioTienda, hash_clave, usuario_actual
from lcdc_api.config import get_settings
from lcdc_api.credito import bloqueada, disponible, usado
from lcdc_api.modelos import (
    TZ,
    Archivo,
    Devolucion,
    Factura,
    LineaCarrito,
    LineaGuardada,
    Notificacion,
    Pago,
    Pedido,
    PedidoLinea,
    Regla,
    Tienda,
    Usuario,
    Vendedor,
)
from lcdc_api.pagos import a_esquema as pago_a_esquema
from lcdc_api.piezas import por_codigo, resumen
from lcdc_api.rutas.carrito import armar
from lcdc_api.rutas.cuenta import estado as estado_factura
from lcdc_api.rutas.cuenta import url_pdf

router = APIRouter(prefix="/v1", tags=["cuenta"])
TIPOS_ARCHIVO = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf"}
MAX_ARCHIVO = 5 * 1024 * 1024
# shortcut: datos de una cuenta de ejemplo; los reales los da el Colt y van en Configuración > Pagos.
CUENTA_TRANSFERENCIAS = {"banco": "Banco de la demo", "tipo_cuenta": "Corriente", "cuenta": "000-000000-0",
                         "titular": "La Casa del Colt, SRL", "rnc": "Pendiente de confirmar con el Colt"}


# --- Inicio -------------------------------------------------------------------------------------

async def _alerta(db, t: Tienda) -> esquemas.Alerta | None:
    dias = (await db.get(Regla, "bloqueo_por_atraso")).dias or 60
    hoy = reloj.hoy()
    f = await db.scalar(select(Factura).where(Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0)
                        .order_by(Factura.fecha).limit(1))
    if f is None or (f.fecha + timedelta(days=dias) - hoy).days > 7:
        return None
    return esquemas.Alerta(factura=f.numero, fecha_bloqueo=f.fecha + timedelta(days=dias), monto=f.saldo,
                           ya_bloquea=(f.fecha + timedelta(days=dias)) <= hoy)


@router.get("/inicio", response_model=esquemas.Inicio, response_model_exclude_unset=True)
async def inicio(u: UsuarioTienda, db: Db):
    t = await db.get(Tienda, u.tienda_id)
    v = await db.get(Vendedor, t.vendedor)
    credito = None
    if u.rol == "tienda-dueno":
        en_uso = await usado(db, t)
        credito = esquemas.Credito(limite=t.limite, usado=en_uso, disponible=t.limite - en_uso, plazo_dias=t.plazo_dias,
                                   bloqueada=await bloqueada(db, t), facturas_vencidas=0)
    ultimo = await db.scalar(select(Pedido).where(Pedido.tienda_id == t.id).order_by(Pedido.recibido.desc()).limit(1))
    recientes = (await db.execute(select(PedidoLinea.codigo).join(Pedido, Pedido.numero == PedidoLinea.pedido)
                                  .where(Pedido.tienda_id == t.id)
                                  .order_by(Pedido.recibido.desc()).limit(30))).scalars()
    de_nuevo = list(dict.fromkeys(recientes))[:6]
    frecuentes = (await historial.frecuentes(db, t.id))[:6]
    piezas = await por_codigo(db, de_nuevo + [f.codigo for f in frecuentes])
    sin_leer = len(list(await db.scalars(select(Notificacion.id).where(Notificacion.tienda_id == t.id,
                                                                       ~Notificacion.leida))))
    opcionales = {}
    if credito:
        opcionales["credito"] = credito
        opcionales["alerta"] = await _alerta(db, t)
    if ultimo:
        opcionales["ultimo_pedido"] = (await pedidos.a_esquemas(db, [ultimo]))[0]
    return esquemas.Inicio(
        **opcionales,
        tienda=esquemas.TiendaInicio(id=t.id, nombre=t.nombre, ciudad=t.ciudad, codigo_cliente=t.codigo_sap,
                                     vendedor=esquemas.VendedorCorto(nombre=v.nombre, telefono=v.telefono,
                                                                     ruta=v.ruta)),
        comprar_de_nuevo=[resumen(*piezas[c]) for c in de_nuevo if c in piezas],
        frecuentes=[esquemas.Frecuente(pieza=resumen(*piezas[f.codigo]), frecuencia=f.frecuencia,
                                       cantidad_habitual=f.cantidad_habitual, ultimo_hace_dias=f.ultimo_hace_dias)
                    for f in frecuentes],
        notificaciones_sin_leer=sin_leer,
    )


# --- Carrito en bloque y repetir ----------------------------------------------------------------

class Linea(BaseModel):
    codigo: str
    cantidad: int = Field(ge=1)


class Lineas(BaseModel):
    lineas: list[Linea] = Field(min_length=1)


async def _sumar(db, u: Usuario, items: list[tuple[str, int]]) -> None:
    piezas = await por_codigo(db, [c for c, _ in items])
    if faltan := [c for c, _ in items if c not in piezas]:
        raise HTTPException(404, f"No existen: {', '.join(faltan)}")
    for codigo, cantidad in items:
        linea = await db.get(LineaCarrito, (u.usuario, codigo))
        if linea:
            linea.cantidad += cantidad
        else:
            db.add(LineaCarrito(usuario=u.usuario, codigo=codigo, cantidad=cantidad))
            await db.flush()


@router.post("/carrito/lineas", response_model=esquemas.Carrito, tags=["carrito"])
async def agregar_varias(datos: Lineas, u: UsuarioTienda, db: Db):
    """Suma al carrito: pedido rápido, "agregar todo" del asistente."""
    await _sumar(db, u, [(x.codigo.strip().upper(), x.cantidad) for x in datos.lineas])
    await db.commit()
    return await armar(db, u)


@router.get("/pedidos/opciones", response_model=esquemas.OpcionesPedido, tags=["pedidos"])
async def opciones(u: UsuarioTienda, db: Db):
    t = await db.get(Tienda, u.tienda_id)
    carrito = await armar(db, u)
    entregas = [esquemas.Opcion(id="ruta", nombre=f"Despacho ruta {t.ciudad}", detalle="Incluido · sale el próximo "
                                "día hábil a las 8:00 a.m.", costo=0),
                esquemas.Opcion(id="retiro", nombre="Retiro en el almacén Duarte",
                                detalle="Listo en 2 horas en horario laborable", costo=0)]
    formas = []
    if t.plazo_dias:
        libre = await disponible(db, t)
        formas.append(esquemas.Opcion(id="credito", nombre=f"Crédito {t.plazo_dias} días",
                                      detalle=f"Disponible RD$ {libre:,.2f}", costo=0,
                                      requiere_aprobacion=Decimal(str(carrito.total)) > libre))
    formas.append(esquemas.Opcion(id="contado", nombre="Pago antes del despacho",
                                  detalle="Tarjeta o transferencia; el almacén despacha al confirmarse", costo=0))
    return esquemas.OpcionesPedido(entregas=entregas, formas_pago=formas)


@router.post("/pedidos/{id}/repetir", response_model=esquemas.Carrito, tags=["pedidos"])
async def repetir(id: str, u: UsuarioTienda, db: Db):
    numero = pedidos.numero_de(id)
    p = await db.get(Pedido, numero) if numero else None
    if p is None or p.tienda_id != u.tienda_id or p.id != id:
        raise HTTPException(404, "No existe ese pedido")
    lineas = await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero))
    await _sumar(db, u, [(x.codigo, x.cantidad) for x in lineas])
    await db.commit()
    return await armar(db, u)


# --- Guardar para después ---------------------------------------------------------------------

async def _guardados(db, u: Usuario) -> list[esquemas.Guardada]:
    filas = list(await db.scalars(select(LineaGuardada).where(LineaGuardada.usuario == u.usuario)
                                  .order_by(LineaGuardada.codigo)))
    piezas = await por_codigo(db, [x.codigo for x in filas])
    return [esquemas.Guardada(pieza=resumen(*piezas[x.codigo]), cantidad=x.cantidad) for x in filas]


@router.get("/carrito/guardados", response_model=list[esquemas.Guardada], tags=["carrito"])
async def guardados(u: UsuarioTienda, db: Db):
    return await _guardados(db, u)


@router.post("/carrito/lineas/{codigo}/guardar", response_model=esquemas.Carrito, tags=["carrito"])
async def guardar(codigo: str, u: UsuarioTienda, db: Db):
    """Saca la pieza del carrito y la deja en "guardado para después"."""
    linea = await db.get(LineaCarrito, (u.usuario, codigo))
    if linea is None:
        raise HTTPException(404, "Esa pieza no está en el carrito")
    guardada = await db.get(LineaGuardada, (u.usuario, codigo))
    if guardada:
        guardada.cantidad += linea.cantidad
    else:
        db.add(LineaGuardada(usuario=u.usuario, codigo=codigo, cantidad=linea.cantidad))
    await db.delete(linea)
    await db.commit()
    return await armar(db, u)


@router.post("/carrito/guardados/{codigo}/mover", response_model=esquemas.Carrito, tags=["carrito"])
async def mover(codigo: str, u: UsuarioTienda, db: Db):
    guardada = await db.get(LineaGuardada, (u.usuario, codigo))
    if guardada is None:
        raise HTTPException(404, "Esa pieza no está guardada")
    await _sumar(db, u, [(codigo, guardada.cantidad)])
    await db.delete(guardada)
    await db.commit()
    return await armar(db, u)


@router.delete("/carrito/guardados/{codigo}", response_model=list[esquemas.Guardada], tags=["carrito"])
async def olvidar(codigo: str, u: UsuarioTienda, db: Db):
    guardada = await db.get(LineaGuardada, (u.usuario, codigo))
    if guardada:
        await db.delete(guardada)
        await db.commit()
    return await _guardados(db, u)


# --- Usuarios de la tienda ----------------------------------------------------------------------

class NuevoComprador(BaseModel):
    nombre: str = Field(min_length=2)
    telefono: str
    correo: str | None = Field(default=None, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@router.post("/tienda/usuarios", response_model=esquemas.UsuarioCorto, status_code=201)
async def invitar(datos: NuevoComprador, u: DuenoTienda, db: Db):
    """El dueño da acceso a un comprador de su tienda. Le llega por WhatsApp."""
    telefono = registro.solo_digitos(datos.telefono)
    if len(telefono) != 10:
        raise HTTPException(422, "El WhatsApp tiene que tener 10 dígitos")
    usuario = (datos.correo or f"{telefono}@{u.tienda_id}.demo").lower()
    if await db.get(Usuario, usuario) or await db.scalar(select(Usuario).where(Usuario.telefono == telefono)):
        raise HTTPException(409, "Ese usuario o ese WhatsApp ya tiene acceso")
    nuevo = Usuario(usuario=usuario, clave_hash=hash_clave(registro._clave_demo()), rol="tienda-comprador",
                    tienda_id=u.tienda_id, nombre=datos.nombre.strip(), telefono=telefono)
    db.add(nuevo)
    eventos.registrar(db, "registro", f"{u.nombre or u.usuario} dio acceso a {datos.nombre} (comprador); WhatsApp a "
                                      f"{registro.telefono_oculto(telefono)}")
    await db.commit()
    return _usuario_corto(nuevo)


class Activo(BaseModel):
    activo: bool


@router.patch("/tienda/usuarios/{usuario}", response_model=esquemas.UsuarioCorto)
async def activar(usuario: str, datos: Activo, u: DuenoTienda, db: Db):
    otro = await db.get(Usuario, usuario)
    if otro is None or otro.tienda_id != u.tienda_id:
        raise HTTPException(404, "No existe ese usuario en tu tienda")
    if otro.rol == "tienda-dueno":
        raise HTTPException(409, "El acceso del dueño lo cambia el Colt")
    otro.activo = datos.activo
    await db.commit()
    return _usuario_corto(otro)


def _usuario_corto(x: Usuario) -> esquemas.UsuarioCorto:
    return esquemas.UsuarioCorto(usuario=x.usuario, nombre=x.nombre, rol=x.rol, telefono=x.telefono, activo=x.activo,
                                 ultimo_acceso=x.ultimo_acceso.astimezone(TZ) if x.ultimo_acceso else None)


# --- Notificaciones -----------------------------------------------------------------------------

@router.get("/notificaciones", response_model=list[esquemas.NotificacionTienda])
async def avisos(u: UsuarioTienda, db: Db):
    filas = await db.scalars(select(Notificacion).where(Notificacion.tienda_id == u.tienda_id)
                             .order_by(Notificacion.id.desc()).limit(50))
    return [esquemas.NotificacionTienda(id=n.id, tipo=n.tipo, titulo=n.titulo, texto=n.texto,
                                        fecha=n.fecha.astimezone(TZ), leida=n.leida,
                                        ref={"tipo": n.ref_tipo, "id": n.ref_id} if n.ref_tipo else None)
            for n in filas]


class Leidas(BaseModel):
    ids: list[int] | None = None  # sin ids: todas


@router.post("/notificaciones/leidas", response_model=esquemas.SinLeer)
async def marcar(datos: Leidas, u: UsuarioTienda, db: Db):
    stmt = update(Notificacion).where(Notificacion.tienda_id == u.tienda_id).values(leida=True)
    if datos.ids is not None:
        stmt = stmt.where(Notificacion.id.in_(datos.ids))
    await db.execute(stmt)
    await db.commit()
    quedan = list(await db.scalars(select(Notificacion.id).where(Notificacion.tienda_id == u.tienda_id,
                                                                 ~Notificacion.leida)))
    return esquemas.SinLeer(sin_leer=len(quedan))


# --- Archivos -----------------------------------------------------------------------------------

@router.post("/archivos", response_model=esquemas.ArchivoSubido, status_code=201, tags=["archivos"])
async def subir(archivo: UploadFile, u: Annotated[Usuario, Depends(usuario_actual)], db: Db):
    """Foto de un comprobante o de una devolución: JPG, PNG, WebP o PDF, hasta 5 MB."""
    tipo = archivo.content_type or ""
    if tipo not in TIPOS_ARCHIVO:
        raise HTTPException(415, "Solo JPG, PNG, WebP o PDF")
    datos = await archivo.read(MAX_ARCHIVO + 1)
    if len(datos) > MAX_ARCHIVO:
        raise HTTPException(413, "El archivo pasa de 5 MB")
    nombre = f"{secrets.token_hex(16)}.{TIPOS_ARCHIVO[tipo]}"
    db.add(Archivo(nombre=nombre, tipo=tipo, datos=datos, subido_por=u.usuario, fecha=reloj.ahora()))
    await db.commit()
    return esquemas.ArchivoSubido(url=f"{get_settings().API_URL}/v1/archivos/{nombre}", tipo=tipo, bytes=len(datos))


@router.get("/archivos/{nombre}", include_in_schema=False)
async def bajar(nombre: str, db: Db):
    a = await db.get(Archivo, nombre)
    if a is None:
        raise HTTPException(404, "No existe")
    return Response(a.datos, media_type=a.tipo, headers={"Cache-Control": "private, max-age=3600"})


# --- Facturas y estado de cuenta ----------------------------------------------------------------

@router.get("/cuenta/facturas/{numero}", response_model=esquemas.FacturaDetalle)
async def factura(numero: str, u: DuenoTienda, db: Db):
    f = await db.get(Factura, numero)
    if f is None or f.tienda_id != u.tienda_id:
        raise HTTPException(404, "No existe esa factura")
    lineas, pedido = [], None
    if f.pedido:
        p = await db.get(Pedido, f.pedido)
        pedido = p.id
        filas = list(await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == f.pedido)
                                      .order_by(PedidoLinea.codigo)))
        piezas = await por_codigo(db, [x.codigo for x in filas])
        devueltas = dict((await db.execute(select(Devolucion.codigo, Devolucion.cantidad).where(
            Devolucion.factura == f.numero, Devolucion.estado != "rechazada"))).all())
        lineas = [esquemas.LineaFactura(pieza=resumen(*piezas[x.codigo]).model_copy(update={"precio": float(x.precio)}),
                                        cantidad=x.cantidad, precio=x.precio,
                                        devolvible=x.cantidad - devueltas.get(x.codigo, 0))
                  for x in filas if f.tipo == "factura"]
    return esquemas.FacturaDetalle(numero=f.numero, tipo=f.tipo, fecha=f.fecha, vence=f.vence, monto=f.monto,
                                   saldo=f.saldo, estado=estado_factura(f, reloj.hoy()), pdf=url_pdf(f.numero),
                                   pedido=pedido, dias=(reloj.hoy() - f.fecha).days, lineas=lineas)


@router.get("/cuenta/movimientos", response_model=esquemas.EstadoDeCuenta)
async def movimientos(u: DuenoTienda, db: Db, mes: Annotated[str | None, Query(pattern=r"^\d{4}-\d{2}$")] = None):
    """Movimientos del mes (por defecto, el actual) y el enlace al PDF del estado de cuenta."""
    return await estado_de_cuenta.del_mes(db, await db.get(Tienda, u.tienda_id), mes)


@router.get("/estados/{tienda}/{mes}.pdf", include_in_schema=False)
async def estado_pdf(tienda: str, mes: str, db: Db, firma: str = ""):
    t = await db.get(Tienda, tienda)
    if t is None or not estado_de_cuenta.firma_valida(tienda, mes, firma):
        raise HTTPException(404, "No existe")
    return Response(await estado_de_cuenta.pdf(db, t, mes), media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="estado-{tienda}-{mes}.pdf"'})


# --- Pagos --------------------------------------------------------------------------------------

@router.get("/pagos/datos-transferencia", response_model=esquemas.DatosTransferencia, tags=["pagos"])
async def datos_transferencia(_: UsuarioTienda):
    return esquemas.DatosTransferencia(**CUENTA_TRANSFERENCIAS)


@router.get("/pagos/tarjetas", response_model=list[esquemas.TarjetaGuardada], tags=["pagos"])
async def tarjetas(u: DuenoTienda):
    """Tarjetas que la tienda guardó en Azul al pagar. La tarjeta vive en Azul; aquí solo la marca y los 4 últimos."""
    try:
        return await adaptadores.tarjetas_guardadas(u.tienda_id)
    except adaptadores.PasarelaNoDisponible as e:
        raise HTTPException(502, str(e)) from e


@router.delete("/pagos/tarjetas/{token}", status_code=204, tags=["pagos"])
async def borrar_tarjeta(token: str, u: DuenoTienda):
    try:
        if not await adaptadores.borrar_tarjeta(u.tienda_id, token):
            raise HTTPException(404, "No existe esa tarjeta")
    except adaptadores.PasarelaNoDisponible as e:
        raise HTTPException(502, str(e)) from e


@router.get("/pagos", response_model=list[esquemas.Pago], tags=["pagos"])
async def mis_pagos(u: DuenoTienda, db: Db, estado: Literal["iniciado", "aprobado", "rechazado", "por_validar"]
                    | None = None):
    stmt = select(Pago).where(Pago.tienda_id == u.tienda_id).order_by(Pago.creado.desc())
    if estado:
        stmt = stmt.where(Pago.estado == estado)
    return [pago_a_esquema(p) for p in await db.scalars(stmt)]


# --- Avisar a mi vendedor -----------------------------------------------------------------------

class Busqueda(BaseModel):
    q: str = Field(min_length=2)
    vehiculo: str | None = None


@router.post("/catalogo/demanda", response_model=esquemas.Hecho, tags=["catalogo"])
async def avisar_al_vendedor(datos: Busqueda, u: UsuarioTienda, db: Db):
    t = await db.get(Tienda, u.tienda_id)
    v = await db.get(Vendedor, t.vendedor)
    texto = datos.q.strip() + (f" · {datos.vehiculo.replace('|', ' ')}" if datos.vehiculo else "")
    demanda.registrar(db, t.id, texto)
    eventos.registrar(db, "pedido", f"{t.nombre} le avisó a {v.nombre} que busca: {texto}", destacado=True)
    await db.commit()
    return esquemas.Hecho(ok=True, mensaje=f"Le avisamos a {v.nombre}; te escribe por WhatsApp.")

