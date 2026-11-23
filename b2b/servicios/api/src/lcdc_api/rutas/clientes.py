"""Clientes, solicitudes de registro y usuarios (BO-05, BO-06, BO-07, BO-13) y el perfil de la tienda (MOV-21)."""

from datetime import timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from lcdc_api import esquemas, eventos, registro, reloj
from lcdc_api.auth import LCDC, Db, Gerencia, UsuarioLcdc, UsuarioTienda, con_rol, hash_clave
from lcdc_api.credito import bloqueada, usado
from lcdc_api.exportar import csv_respuesta
from lcdc_api.modelos import TZ, Factura, Pedido, Regla, Solicitud, Tienda, Usuario, Vendedor
from lcdc_api.piezas import LISTAS
from lcdc_api.rutas.cuenta import estado as estado_factura
from lcdc_api.rutas.cuenta import url_pdf

router = APIRouter(prefix="/v1", tags=["backoffice"])
Credito = Annotated[Usuario, Depends(con_rol("lcdc-credito", "lcdc-gerencia", "ampirics-admin"))]
Ventas = Annotated[Usuario, Depends(con_rol("lcdc-ventas", "lcdc-credito", "lcdc-gerencia", "ampirics-admin"))]
ROLES = {
    "tienda-dueno": ("Dueño de tienda", "Pide, ve su cuenta, paga y maneja los usuarios de su tienda"),
    "tienda-comprador": ("Comprador de tienda", "Catálogo y pedidos; sin pagos ni usuarios"),
    "lcdc-ventas": ("Ventas", "Pedidos, clientes y solicitudes de registro"),
    "lcdc-credito": ("Crédito", "Aprobaciones de crédito, bloqueos y pagos"),
    "lcdc-almacen": ("Almacén", "Pedidos por preparar y despachar, devoluciones recibidas"),
    "lcdc-gerencia": ("Gerencia", "Dashboard, reportes y configuración"),
    "ampirics-admin": ("Administrador", "Consola de la demo, integración y simuladores"),
}


def _usuario(u: Usuario) -> esquemas.UsuarioCorto:
    return esquemas.UsuarioCorto(usuario=u.usuario, nombre=u.nombre, rol=u.rol, telefono=u.telefono, activo=u.activo,
                                 ultimo_acceso=u.ultimo_acceso.astimezone(TZ) if u.ultimo_acceso else None)


async def _vendedor(db, codigo: str) -> tuple[esquemas.VendedorCorto, Vendedor]:
    v = await db.get(Vendedor, codigo)
    return esquemas.VendedorCorto(nombre=v.nombre, telefono=v.telefono, ruta=v.ruta), v


async def _estado(db, t: Tienda, pendientes: set[str]) -> str:
    if await bloqueada(db, t):
        return "bloqueado"
    if t.id in pendientes:
        return "pendiente"
    return "activo" if t.piloto else "sin_acceso"


# --- Solicitudes de registro --------------------------------------------------------------------

def _solicitud(s: Solicitud, t: Tienda) -> esquemas.SolicitudBo:
    return esquemas.SolicitudBo(id=s.id, nombre=s.nombre, telefono=s.telefono, correo=s.correo, canal=s.canal,
                                fecha=s.creada.astimezone(TZ), estado=s.estado, rnc=registro.rnc_bonito(s.rnc),
                                rnc_verificado=True, razon_social=t.nombre, codigo_cliente=t.codigo_sap,
                                direccion=t.direccion, usuario_nuevo=s.correo or f"{s.telefono}@{t.id}.demo")


@router.get("/bo/solicitudes", response_model=list[esquemas.SolicitudBo])
async def solicitudes(_: Ventas, db: Db, estado: Literal["en_revision", "aprobada", "rechazada"] = "en_revision"):
    filas = (await db.execute(select(Solicitud, Tienda).join(Tienda, Tienda.id == Solicitud.tienda_id)
                              .where(Solicitud.estado == estado).order_by(Solicitud.creada))).all()
    return [_solicitud(s, t) for s, t in filas]


class Decision(BaseModel):
    estado: Literal["aprobada", "rechazada"]
    motivo: str | None = None
    tipo: str | None = None
    lista_precios: str | None = None
    vendedor: str | None = None
    limite: Decimal | None = Field(default=None, ge=0)
    piloto: bool = True


@router.post("/bo/solicitudes/{id}/estado", response_model=esquemas.SolicitudBo)
async def decidir(id: str, datos: Decision, u: Ventas, db: Db):
    s = await registro.una(db, id)
    if datos.estado == "rechazada":
        registro.rechazar(db, s, u.nombre or u.usuario, datos.motivo)
    else:
        if s.estado != "en_revision":
            raise HTTPException(409, "Esa solicitud no está en revisión")
        await _validar_cambios(db, datos.lista_precios, datos.vendedor)
        await registro.aprobar(db, s, u.nombre or u.usuario, datos.model_dump(exclude={"estado", "motivo"}))
    await db.commit()
    return _solicitud(s, await db.get(Tienda, s.tienda_id))


async def _validar_cambios(db, lista: str | None, vendedor: str | None) -> None:
    if lista is not None and lista not in LISTAS:
        raise HTTPException(422, f"Lista de precios no válida; opciones: {', '.join(LISTAS)}")
    if vendedor is not None and await db.get(Vendedor, vendedor) is None:
        raise HTTPException(422, "Ese vendedor no existe")


# --- Clientes -----------------------------------------------------------------------------------

@router.get("/bo/clientes", response_model=esquemas.Clientes)
async def clientes(_: UsuarioLcdc, db: Db,
                   estado: Literal["activo", "bloqueado", "pendiente", "sin_acceso"] | None = None,
                   piloto: bool | None = None, vendedor: str | None = None, tipo: str | None = None,
                   lista_precios: str | None = None, formato: Literal["json", "csv"] = "json"):
    pendientes = set(await db.scalars(select(Solicitud.tienda_id).where(Solicitud.estado == "en_revision")))
    items = []
    for t in await db.scalars(select(Tienda).order_by(Tienda.nombre)):
        fila = esquemas.ClienteFila(id=t.id, nombre=t.nombre, codigo_sap=t.codigo_sap, ciudad=t.ciudad, tipo=t.tipo,
                                    lista_precios=t.lista_precios, vendedor=(await db.get(Vendedor, t.vendedor)).nombre,
                                    limite=t.limite, estado=await _estado(db, t, pendientes), piloto=t.piloto)
        if ((estado and fila.estado != estado) or (piloto is not None and t.piloto != piloto)
                or (vendedor and t.vendedor != vendedor) or (tipo and t.tipo != tipo)
                or (lista_precios and t.lista_precios != lista_precios)):
            continue
        items.append(fila)
    if formato == "csv":
        return csv_respuesta("clientes", ["Código", "Cliente", "Ciudad", "Tipo", "Lista", "Vendedor", "Límite",
                                          "Estado", "Piloto"],
                             [[c.codigo_sap, c.nombre, c.ciudad, c.tipo, c.lista_precios, c.vendedor, f"{c.limite:.2f}",
                               c.estado, "sí" if c.piloto else "no"] for c in items])
    total = await db.scalar(select(func.count()).select_from(Tienda))
    return esquemas.Clientes(total=total, piloto=await db.scalar(select(func.count()).where(Tienda.piloto)),
                             solicitudes=len(pendientes), items=items)


async def ficha(db, id: str) -> esquemas.Ficha:
    t = await db.get(Tienda, id)
    if t is None:
        raise HTTPException(404, "No existe ese cliente")
    vend, v = await _vendedor(db, t.vendedor)
    en_uso = await usado(db, t)
    hoy = reloj.hoy()
    dias_bloqueo = (await db.get(Regla, "bloqueo_por_atraso")).dias or 60
    abiertas = []
    for f in await db.scalars(select(Factura).where(Factura.tienda_id == t.id, Factura.tipo == "factura",
                                                    Factura.saldo > 0).order_by(Factura.fecha)):
        dias = (hoy - f.fecha).days
        bloquea = f.fecha + timedelta(days=dias_bloqueo)
        alerta = (f"bloquea el {bloquea:%d/%m}" if 0 <= (bloquea - hoy).days <= 7 else
                  "ya pasó los días de bloqueo" if dias > dias_bloqueo else None)
        abiertas.append(esquemas.FacturaAbierta(numero=f.numero, tipo=f.tipo, fecha=f.fecha, vence=f.vence,
                                                monto=f.monto, saldo=f.saldo, estado=estado_factura(f, hoy),
                                                pdf=url_pdf(f.numero), dias=dias, alerta=alerta))
    pedidos = await db.scalars(select(Pedido).where(Pedido.tienda_id == t.id).order_by(Pedido.recibido.desc()).limit(5))
    pendientes = set(await db.scalars(select(Solicitud.tienda_id).where(Solicitud.estado == "en_revision")))
    esta_bloqueada = await bloqueada(db, t)
    vencidas = [f for f in abiertas if f.estado == "vencida"]
    return esquemas.Ficha(
        id=t.id, nombre=t.nombre, rnc=registro.rnc_bonito(t.rnc), codigo_sap=t.codigo_sap, direccion=t.direccion,
        ciudad=t.ciudad, telefono=t.telefono, tipo=t.tipo, lista_precios=t.lista_precios, piloto=t.piloto,
        bloqueada=t.bloqueada, estado=await _estado(db, t, pendientes),
        credito=esquemas.Credito(limite=t.limite, usado=en_uso, disponible=t.limite - en_uso, plazo_dias=t.plazo_dias,
                                 bloqueada=esta_bloqueada, facturas_vencidas=len(vencidas)),
        vencido=sum(f.saldo for f in vencidas), vendedor=vend, comision_pct=v.comision_pct,
        usuarios=[_usuario(u) for u in await db.scalars(select(Usuario).where(Usuario.tienda_id == t.id)
                                                         .order_by(Usuario.rol, Usuario.usuario))],
        ultimos_pedidos=[esquemas.PedidoCorto(id=p.id, recibido=p.recibido.astimezone(TZ), canal=p.canal,
                                              total=p.total, estado=p.estado) for p in pedidos],
        facturas_abiertas=abiertas,
    )


@router.get("/bo/clientes/{id}", response_model=esquemas.Ficha)
async def ver_cliente(id: str, _: UsuarioLcdc, db: Db):
    return await ficha(db, id)


class CambioCliente(BaseModel):
    piloto: bool | None = None
    bloqueada: bool | None = None
    limite: Decimal | None = Field(default=None, ge=0)
    tipo: str | None = None
    lista_precios: str | None = None
    vendedor: str | None = None


@router.patch("/bo/clientes/{id}", response_model=esquemas.Ficha)
async def cambiar_cliente(id: str, datos: CambioCliente, u: Credito, db: Db):
    t = await db.get(Tienda, id)
    if t is None:
        raise HTTPException(404, "No existe ese cliente")
    await _validar_cambios(db, datos.lista_precios, datos.vendedor)
    cambios = datos.model_dump(exclude_none=True)
    for campo, valor in cambios.items():
        setattr(t, campo, valor)
    if cambios:
        eventos.registrar(db, "credito", f"{u.nombre or u.usuario} cambió {t.nombre}: "
                          + ", ".join(f"{k} = {v}" for k, v in cambios.items()), destacado="bloqueada" in cambios)
    await db.commit()
    return await ficha(db, id)


# --- Usuarios -----------------------------------------------------------------------------------

@router.get("/bo/usuarios", response_model=esquemas.Usuarios)
async def usuarios(_: Gerencia, db: Db):
    todos = list(await db.scalars(select(Usuario).order_by(Usuario.rol, Usuario.usuario)))
    roles = [esquemas.Rol(rol=r, nombre=n, descripcion=d, usuarios=sum(u.rol == r for u in todos))
             for r, (n, d) in ROLES.items()]
    return esquemas.Usuarios(roles=roles, items=[_usuario(u) for u in todos])


class NuevoUsuario(BaseModel):
    usuario: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    nombre: str
    rol: Literal["lcdc-ventas", "lcdc-credito", "lcdc-almacen", "lcdc-gerencia"]


@router.post("/bo/usuarios", response_model=esquemas.UsuarioCorto, status_code=201)
async def invitar(datos: NuevoUsuario, u: Gerencia, db: Db):
    correo = datos.usuario.strip().lower()
    if await db.get(Usuario, correo):
        raise HTTPException(409, "Ese usuario ya existe")
    nuevo = Usuario(usuario=correo, nombre=datos.nombre, rol=datos.rol,
                    clave_hash=hash_clave(registro._clave_demo()))  # shortcut: clave de la demo, sin invitación
    db.add(nuevo)
    eventos.registrar(db, "regla", f"{u.nombre or u.usuario} creó el usuario {correo} ({ROLES[datos.rol][0]})")
    await db.commit()
    return _usuario(nuevo)


class CambioUsuario(BaseModel):
    rol: Literal[tuple(LCDC)] | None = None  # type: ignore[valid-type]
    activo: bool | None = None


@router.patch("/bo/usuarios/{usuario}", response_model=esquemas.UsuarioCorto)
async def cambiar_usuario(usuario: str, datos: CambioUsuario, u: Gerencia, db: Db):
    otro = await db.get(Usuario, usuario)
    if otro is None:
        raise HTTPException(404, "No existe ese usuario")
    if otro.usuario == u.usuario and datos.activo is False:
        raise HTTPException(409, "No puedes desactivarte a ti mismo")
    if datos.rol and otro.tienda_id:
        raise HTTPException(409, "Los usuarios de una tienda se manejan desde su tienda")
    for campo, valor in datos.model_dump(exclude_none=True).items():
        setattr(otro, campo, valor)
    await db.commit()
    return _usuario(otro)


# --- Perfil de la tienda ------------------------------------------------------------------------

@router.get("/tienda", response_model=esquemas.PerfilTienda, tags=["cuenta"])
async def perfil(u: UsuarioTienda, db: Db):
    t = await db.get(Tienda, u.tienda_id)
    vend, _ = await _vendedor(db, t.vendedor)
    return esquemas.PerfilTienda(
        nombre=t.nombre, rnc=registro.rnc_bonito(t.rnc), codigo_cliente=t.codigo_sap, tipo=t.tipo,
        lista_precios=t.lista_precios, direccion=t.direccion, ciudad=t.ciudad, telefono=t.telefono,
        usuarios=[_usuario(x) for x in await db.scalars(select(Usuario).where(Usuario.tienda_id == t.id)
                                                         .order_by(Usuario.rol))],
        vendedor=vend)
