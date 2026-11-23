"""Tablas de la base. Imitan lo que SAP B1 guarda; SAP sigue siendo la única fuente."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import JSON, DateTime, ForeignKey, Identity, LargeBinary, Numeric, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

Dinero = Numeric(12, 2)
TZ = timezone(timedelta(hours=-4))  # República Dominicana, sin horario de verano


class Base(DeclarativeBase):
    pass


class Tienda(Base):
    __tablename__ = "tiendas"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    nombre: Mapped[str]
    ciudad: Mapped[str]
    limite: Mapped[Decimal] = mapped_column(Dinero)
    usado: Mapped[Decimal] = mapped_column(Dinero)  # saldo con el que arranca la demo, no el actual
    plazo_dias: Mapped[int]
    bloqueada: Mapped[bool]
    # Datos del socio de negocio en SAP.
    rnc: Mapped[str] = mapped_column(String(11), unique=True)
    codigo_sap: Mapped[str] = mapped_column(String(20))
    telefono: Mapped[str] = mapped_column(String(10))
    direccion: Mapped[str]
    tipo: Mapped[str] = mapped_column(String(30))
    lista_precios: Mapped[str] = mapped_column(String(30))
    vendedor: Mapped[str] = mapped_column(ForeignKey("vendedores.codigo"))
    # En la lista blanca del piloto: solo esas tiendas entran a la plataforma.
    piloto: Mapped[bool]


class Vendedor(Base):
    __tablename__ = "vendedores"

    codigo: Mapped[str] = mapped_column(String(10), primary_key=True)
    nombre: Mapped[str]
    ruta: Mapped[str]
    telefono: Mapped[str] = mapped_column(String(10))
    comision_pct: Mapped[Decimal] = mapped_column(Numeric(4, 2))


class Usuario(Base):
    __tablename__ = "usuarios"

    usuario: Mapped[str] = mapped_column(String(120), primary_key=True)
    clave_hash: Mapped[str]
    rol: Mapped[str] = mapped_column(String(40))
    tienda_id: Mapped[str | None] = mapped_column(ForeignKey("tiendas.id"))
    nombre: Mapped[str | None]
    telefono: Mapped[str | None] = mapped_column(String(10))
    activo: Mapped[bool] = mapped_column(default=True, server_default="true")
    ultimo_acceso: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # "Olvidé mi contraseña": código de 6 dígitos que llega por WhatsApp o correo.
    codigo_recuperacion: Mapped[str | None] = mapped_column(String(6))
    recuperacion_vence: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Pieza(Base):
    __tablename__ = "piezas"

    codigo: Mapped[str] = mapped_column(String(40), primary_key=True)
    nombre: Mapped[str]
    marca: Mapped[str]
    referencia: Mapped[str]
    precio: Mapped[Decimal] = mapped_column(Dinero)
    categoria: Mapped[str] = mapped_column(String(40), index=True)
    # Vehículo al que aplica; vacío en productos genéricos.
    veh_marca: Mapped[str | None] = mapped_column(index=True)
    veh_modelo: Mapped[str | None]
    anio_desde: Mapped[int | None]
    anio_hasta: Mapped[int | None]
    motor: Mapped[str | None]
    fotos: Mapped[list[str]] = mapped_column(JSON, default=list)


class Existencia(Base):
    __tablename__ = "existencias"

    codigo: Mapped[str] = mapped_column(ForeignKey("piezas.codigo"), primary_key=True)
    almacen: Mapped[str] = mapped_column(String(40), primary_key=True)
    cantidad: Mapped[int]


class LineaCarrito(Base):
    __tablename__ = "carrito_lineas"

    usuario: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"), primary_key=True)
    codigo: Mapped[str] = mapped_column(ForeignKey("piezas.codigo"), primary_key=True)
    cantidad: Mapped[int]


class LineaGuardada(Base):
    """"Guardar para después": piezas que la tienda sacó del carrito sin perderlas."""

    __tablename__ = "carrito_guardados"

    usuario: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"), primary_key=True)
    codigo: Mapped[str] = mapped_column(ForeignKey("piezas.codigo"), primary_key=True)
    cantidad: Mapped[int]


class Factura(Base):
    __tablename__ = "facturas"

    numero: Mapped[str] = mapped_column(String(20), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    tipo: Mapped[str] = mapped_column(String(20))
    fecha: Mapped[date]
    vence: Mapped[date]
    monto: Mapped[Decimal] = mapped_column(Dinero)
    saldo: Mapped[Decimal] = mapped_column(Dinero)
    # Pedido que se facturó. Vacío en las facturas sembradas.
    pedido: Mapped[int | None] = mapped_column(ForeignKey("pedidos.numero"))


class Pago(Base):
    __tablename__ = "pagos"

    numero: Mapped[int] = mapped_column(Identity(start=91), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    usuario: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"))
    metodo: Mapped[str] = mapped_column(String(20))
    monto: Mapped[Decimal] = mapped_column(Dinero)
    estado: Mapped[str] = mapped_column(String(20))
    facturas: Mapped[list[str]] = mapped_column(JSON)
    comprobante_url: Mapped[str | None]
    creado: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    autorizacion: Mapped[str | None] = mapped_column(String(20))
    detalle: Mapped[str | None]
    sap_doc: Mapped[str | None] = mapped_column(String(20))  # el pago recibido en SAP, cuando entra

    @property
    def id(self) -> str:
        return f"PG-{self.numero:05d}"


class Pedido(Base):
    __tablename__ = "pedidos"

    numero: Mapped[int] = mapped_column(Identity(start=10870), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    usuario: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"))
    canal: Mapped[str] = mapped_column(String(20))
    estado: Mapped[str] = mapped_column(String(30), index=True)
    recibido: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fuera_de_horario: Mapped[bool]
    almacen: Mapped[str] = mapped_column(String(40))
    nota: Mapped[str | None]
    motivo: Mapped[str | None]
    subtotal: Mapped[Decimal] = mapped_column(Dinero)
    itbis: Mapped[Decimal] = mapped_column(Dinero)
    total: Mapped[Decimal] = mapped_column(Dinero)
    orden_sap: Mapped[str | None] = mapped_column(String(20))
    factura: Mapped[str | None] = mapped_column(String(20))
    entrega: Mapped[str] = mapped_column(String(20), default="ruta", server_default="ruta")  # ruta, retiro
    forma_pago: Mapped[str] = mapped_column(String(20), default="credito", server_default="credito")  # o contado
    orden_compra: Mapped[str | None] = mapped_column(String(40))
    requiere_gerente: Mapped[bool] = mapped_column(default=False, server_default="false")

    @property
    def id(self) -> str:
        return f"P-{self.recibido.astimezone(TZ):%y}-{self.numero}"


class PedidoLinea(Base):
    __tablename__ = "pedido_lineas"

    pedido: Mapped[int] = mapped_column(ForeignKey("pedidos.numero"), primary_key=True)
    codigo: Mapped[str] = mapped_column(ForeignKey("piezas.codigo"), primary_key=True)
    cantidad: Mapped[int]
    precio: Mapped[Decimal] = mapped_column(Dinero)
    por_confirmar: Mapped[bool]


class PedidoEvento(Base):
    __tablename__ = "pedido_eventos"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    pedido: Mapped[int] = mapped_column(ForeignKey("pedidos.numero"), index=True)
    estado: Mapped[str] = mapped_column(String(30))
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ColaSap(Base):
    """Pedidos por enviar a SAP. Si SAP no responde, el pedido espera aquí y se reintenta."""

    __tablename__ = "cola_sap"

    pedido: Mapped[int] = mapped_column(ForeignKey("pedidos.numero"), primary_key=True)
    intentos: Mapped[int] = mapped_column(default=0)
    siguiente: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    ultimo_error: Mapped[str | None]


class IntegracionEvento(Base):
    """Bitácora de integración: cada intento de envío a SAP con su resultado."""

    __tablename__ = "integracion_eventos"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    pedido: Mapped[int] = mapped_column(ForeignKey("pedidos.numero"), index=True)
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    resultado: Mapped[str] = mapped_column(String(10))
    detalle: Mapped[str]


# Tablas del SAP simulado. Solo las toca lcdc_api.sap_simulado, como si fuera otro sistema.
class SapOrden(Base):
    __tablename__ = "sap_ordenes"

    doc_num: Mapped[int] = mapped_column(Identity(start=500200), primary_key=True)
    num_at_card: Mapped[str] = mapped_column(String(30), unique=True)
    card_code: Mapped[str] = mapped_column(String(40))
    vendedor: Mapped[str | None] = mapped_column(String(10))  # SalesPersonCode: a quién va la comisión
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    comentarios: Mapped[str | None]
    lineas: Mapped[list[dict]] = mapped_column(JSON)
    total: Mapped[Decimal] = mapped_column(Dinero)


class SapEstado(Base):
    __tablename__ = "sap_estado"

    id: Mapped[int] = mapped_column(primary_key=True)
    en_linea: Mapped[bool]


class Devolucion(Base):
    __tablename__ = "devoluciones"

    numero: Mapped[int] = mapped_column(Identity(start=34), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    usuario: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"))
    factura: Mapped[str] = mapped_column(ForeignKey("facturas.numero"))
    codigo: Mapped[str] = mapped_column(ForeignKey("piezas.codigo"))
    cantidad: Mapped[int]
    motivo: Mapped[str]
    foto_url: Mapped[str | None]
    estado: Mapped[str] = mapped_column(String(20))  # recibida, en_revision, nota_emitida, rechazada
    nota_credito: Mapped[str | None] = mapped_column(String(20))
    creada: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    @property
    def id(self) -> str:
        return f"D-{self.numero:05d}"


class Demanda(Base):
    """Lo que una tienda pidió y no había o no se vende: búsquedas sin resultado y piezas sin existencia."""

    __tablename__ = "demanda"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"))
    descripcion: Mapped[str]
    codigo: Mapped[str | None] = mapped_column(ForeignKey("piezas.codigo"))
    en_catalogo: Mapped[bool]


class Solicitud(Base):
    """Registro de una tienda: RNC, código por WhatsApp y revisión del Colt antes de darle acceso."""

    __tablename__ = "solicitudes"

    numero: Mapped[int] = mapped_column(Identity(start=391), primary_key=True)
    rnc: Mapped[str] = mapped_column(String(11), index=True)
    tienda_id: Mapped[str | None] = mapped_column(ForeignKey("tiendas.id"))  # el socio de SAP con ese RNC
    nombre: Mapped[str]  # quien se registra
    telefono: Mapped[str] = mapped_column(String(10))
    correo: Mapped[str | None]
    canal: Mapped[str] = mapped_column(String(20))
    estado: Mapped[str] = mapped_column(String(20))  # codigo_pendiente, en_revision, aprobada, rechazada
    codigo: Mapped[str] = mapped_column(String(6))
    codigo_vence: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    intentos: Mapped[int] = mapped_column(default=0)
    creada: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revisada: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    motivo: Mapped[str | None]
    usuario: Mapped[str | None]  # la cuenta que se creó al aprobarla

    @property
    def id(self) -> str:
        return f"SR-{self.numero:04d}"


class Notificacion(Base):
    """Avisos de la tienda (MOV-20). Los ve cualquier usuario de la tienda."""

    __tablename__ = "notificaciones"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    tipo: Mapped[str] = mapped_column(String(30))
    titulo: Mapped[str]
    texto: Mapped[str]
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    leida: Mapped[bool] = mapped_column(default=False)
    ref_tipo: Mapped[str | None] = mapped_column(String(20))  # pedido, factura, pago, devolucion
    ref_id: Mapped[str | None] = mapped_column(String(20))


class Archivo(Base):
    """Fotos de comprobantes y de devoluciones. Se sirven por un nombre que no se puede adivinar."""

    __tablename__ = "archivos"

    nombre: Mapped[str] = mapped_column(String(60), primary_key=True)
    tipo: Mapped[str] = mapped_column(String(40))
    datos: Mapped[bytes] = mapped_column(LargeBinary)
    subido_por: Mapped[str] = mapped_column(ForeignKey("usuarios.usuario"))
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class WhatsappConversacion(Base):
    """En qué paso del menú va cada número y lo que eligió."""

    __tablename__ = "whatsapp_conversaciones"

    telefono: Mapped[str] = mapped_column(String(10), primary_key=True)
    paso: Mapped[str] = mapped_column(String(30))
    datos: Mapped[dict] = mapped_column(JSON, default=dict)
    actualizado: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class WhatsappMensaje(Base):
    __tablename__ = "whatsapp_mensajes"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    telefono: Mapped[str] = mapped_column(String(10), index=True)
    de: Mapped[str] = mapped_column(String(10))  # cliente o bot
    texto: Mapped[str]
    datos: Mapped[dict] = mapped_column(JSON, default=dict)  # botones, lista, tarjeta, enlace
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Evento(Base):
    """Registro de eventos en vivo de la consola de la demo."""

    __tablename__ = "eventos"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    tipo: Mapped[str] = mapped_column(String(20))
    texto: Mapped[str]
    destacado: Mapped[bool] = mapped_column(default=False)


class DemoEstado(Base):
    """Estado de la consola de la demo: cuánto se adelantó el reloj y si la cola de SAP está en pausa."""

    __tablename__ = "demo_estado"

    id: Mapped[int] = mapped_column(primary_key=True)
    minutos: Mapped[int] = mapped_column(default=0)
    cola_pausada: Mapped[bool] = mapped_column(default=False)
    # Horario de la tienda del Colt: días (0 = lunes) y horas en que se atiende.
    horario: Mapped[dict] = mapped_column(JSON, default=lambda: {"dias": [0, 1, 2, 3, 4, 5], "abre": 8, "cierra": 18},
                                          server_default='{"dias": [0, 1, 2, 3, 4, 5], "abre": 8, "cierra": 18}')


class AzulTarjeta(Base):
    """Tarjeta guardada en Azul para un cliente del comercio. Azul guarda la tarjeta; el comercio solo ve esto."""

    __tablename__ = "azul_tarjetas"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # el token
    cliente: Mapped[str] = mapped_column(String(40), index=True)
    marca: Mapped[str] = mapped_column(String(20))
    ultimos4: Mapped[str] = mapped_column(String(4))
    vence: Mapped[str] = mapped_column(String(5))
    titular: Mapped[str | None]
    creada: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SapPago(Base):
    """Pago recibido en SAP, aplicado a facturas."""

    __tablename__ = "sap_pagos"

    doc_num: Mapped[int] = mapped_column(Identity(start=70100), primary_key=True)
    referencia: Mapped[str] = mapped_column(String(30), unique=True)  # el id del pago de la plataforma
    card_code: Mapped[str] = mapped_column(String(40))
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    metodo: Mapped[str] = mapped_column(String(20))
    total: Mapped[Decimal] = mapped_column(Dinero)
    facturas: Mapped[list[dict]] = mapped_column(JSON)


class SapVentaCalle(Base):
    """Ventas de los vendedores fuera de la plataforma (en la calle). Las trae SAP; en la demo, con semilla fija."""

    __tablename__ = "sap_ventas_calle"

    vendedor: Mapped[str] = mapped_column(String(10), primary_key=True)
    mes: Mapped[str] = mapped_column(String(7), primary_key=True)
    monto: Mapped[Decimal] = mapped_column(Dinero)


class AzulSesion(Base):
    """Azul simulado: una página de pago por pago. Nunca guarda el número de tarjeta, solo los 4 últimos."""

    __tablename__ = "azul_sesiones"

    pago: Mapped[str] = mapped_column(String(20), primary_key=True)
    monto: Mapped[Decimal] = mapped_column(Dinero)
    descripcion: Mapped[str]
    cliente: Mapped[str | None] = mapped_column(String(40))  # para ofrecer sus tarjetas guardadas
    # Marca, 4 últimos y vencimiento de una tarjeta que se guarda al aprobarse. Nunca el número completo.
    por_guardar: Mapped[dict | None] = mapped_column(JSON)
    estado: Mapped[str] = mapped_column(String(20))  # pendiente, aprobada, rechazada
    ultimos4: Mapped[str | None] = mapped_column(String(4))
    autorizacion: Mapped[str | None] = mapped_column(String(20))
    rrn: Mapped[str | None] = mapped_column(String(20))
    mensaje: Mapped[str | None]
    avisado: Mapped[bool] = mapped_column(default=False)
    creado: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Regla(Base):
    __tablename__ = "reglas"

    clave: Mapped[str] = mapped_column(String(60), primary_key=True)
    nombre: Mapped[str]
    descripcion: Mapped[str]
    opciones: Mapped[list[str]] = mapped_column(JSON)
    valor: Mapped[str]
    dias: Mapped[int | None]
