"""Formas de respuesta. Copiadas de paquetes/contrato/openapi.yaml; las pruebas validan contra ese archivo."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, field_validator

Existencia = Literal["disponible", "pocas", "sin"]


class TiendaCorta(BaseModel):
    id: str
    nombre: str


class Sesion(BaseModel):
    token: str
    usuario: str
    rol: str
    tienda: TiendaCorta | None


class Categoria(BaseModel):
    id: str
    nombre: str
    icono: str


class Vehiculos(BaseModel):
    nivel: Literal["marca", "modelo", "anio", "motor"]
    opciones: list[str]


class PiezaResumen(BaseModel):
    codigo: str
    nombre: str
    marca: str
    referencia: str
    precio: float
    existencia: Existencia
    foto: str | None


class Busqueda(BaseModel):
    total: int
    pagina: int
    piezas: list[PiezaResumen]


class Almacen(BaseModel):
    almacen: str
    cantidad: int


class PiezaDetalle(PiezaResumen):
    fotos: list[str]
    almacenes: list[Almacen]
    alternativas: list[PiezaResumen]
    compatibilidad: list[str]
    se_compra_con: list[PiezaResumen]


class LineaCarrito(BaseModel):
    pieza: PiezaResumen
    cantidad: int
    subtotal: float
    por_confirmar: bool


class Carrito(BaseModel):
    lineas: list[LineaCarrito]
    subtotal: float
    itbis: float
    total: float
    pasa_del_disponible_por: float


class LineaValidada(BaseModel):
    codigo: str
    cantidad: int
    resultado: Literal["encontrado", "sin_existencia", "no_existe"]
    pieza: PiezaResumen | None = None


EstadoPedido = Literal["recibido", "en_espera_de_credito", "aprobado", "en_preparacion", "despachado",
                       "entregado", "rechazado"]
Canal = Literal["app", "web", "whatsapp"]


class EventoPedido(BaseModel):
    estado: EstadoPedido
    fecha: datetime


class Pedido(BaseModel):
    id: str
    tienda: str
    canal: Canal
    estado: EstadoPedido
    recibido: datetime
    fuera_de_horario: bool
    almacen: str
    lineas: list[LineaCarrito]
    total: float
    orden_sap: str | None
    en_cola: bool
    factura: str | None
    historial: list[EventoPedido]
    subtotal: float
    itbis: float
    por_confirmar: int
    sap_estado: str
    entrega: Literal["ruta", "retiro"]
    forma_pago: Literal["credito", "contado"]
    orden_compra: str | None


class Credito(BaseModel):
    limite: float
    usado: float
    disponible: float
    plazo_dias: int
    bloqueada: bool
    facturas_vencidas: int


class Factura(BaseModel):
    numero: str
    tipo: Literal["factura", "nota_credito"]
    fecha: date
    vence: date
    monto: float
    saldo: float
    estado: Literal["pendiente", "vencida", "pagada"]
    pdf: str | None


class Pago(BaseModel):
    id: str
    metodo: Literal["tarjeta", "transferencia"]
    monto: float
    estado: Literal["iniciado", "aprobado", "rechazado", "por_validar"]
    pagina_de_pago: str | None
    facturas: list[str]
    fecha: datetime
    autorizacion: str | None
    detalle: str | None  # el motivo del rechazo o cómo se aplicó


class Devolucion(BaseModel):
    id: str
    factura: str
    codigo: str
    cantidad: int
    motivo: str
    estado: Literal["recibida", "en_revision", "nota_emitida", "rechazada"]
    nota_credito: str | None
    fecha: datetime
    foto_url: str | None


class Pregunta(BaseModel):
    id: str
    texto: str


class PiezaSugerida(PiezaResumen):
    """Pieza de una respuesta del asistente; lo de la costumbre va solo en "¿qué me falta?"."""

    cantidad_sugerida: int | None = None
    frecuencia: str | None = None
    ultimo_hace_dias: int | None = None


class Respuesta(BaseModel):
    texto: str
    piezas: list[PiezaSugerida]
    accion: str | None

    @field_validator("piezas", mode="before")
    @classmethod
    def _sugeridas(cls, v):
        return [x.model_dump() if isinstance(x, PiezaResumen) else x for x in v]


class Dashboard(BaseModel):
    class PorCanal(BaseModel):
        app: int
        web: int
        whatsapp: int

    class VentaHora(BaseModel):
        hora: int
        monto: float
        fuera_de_horario: bool

    ventas_hoy: float
    pedidos: int
    fuera_de_horario: int
    fuera_de_horario_monto: float
    en_espera_de_credito: int
    en_espera_de_credito_monto: float
    devoluciones_abiertas: int
    tiendas_activas: int
    tiendas_piloto: int
    por_canal: PorCanal
    ventas_por_hora: list[VentaHora]


class DemandaFila(BaseModel):
    descripcion: str
    veces: int
    tiendas: int
    en_catalogo: bool
    nombres_tiendas: list[str]
    ultima: datetime
    motivo: Literal["sin_existencia", "no_esta_en_catalogo"]


class Regla(BaseModel):
    clave: str
    nombre: str
    descripcion: str
    opciones: list[str]
    valor: str
    dias: int | None


# --- Consola de la demo -------------------------------------------------------------------------

class CuentaDemo(BaseModel):
    usuario: str
    rol: str
    tienda: str | None
    descripcion: str


class EstadoSap(BaseModel):
    estado: Literal["en_linea", "lento", "caido"]
    latencia_ms: int | None


class EstadoDemo(BaseModel):
    reloj: datetime
    adelanto_minutos: int
    sap: EstadoSap
    cola: int
    cola_pausada: bool
    cola_desde: datetime | None
    ultimo_evento: str | None


class Servicio(BaseModel):
    clave: str
    nombre: str
    detalle: str
    estado: Literal["ok", "lento", "caido"]
    latencia_ms: int | None


class Entorno(BaseModel):
    colt: list[Servicio]
    ampirics: list[Servicio]


class TablaDemo(BaseModel):
    nombre: str
    filas: int


class ConsultaDemo(BaseModel):
    consulta: str
    columnas: list[str]
    filas: list[list[str | None]]


class FilaCola(BaseModel):
    pedido: str
    tienda: str
    entro: datetime
    intentos: int
    proximo_intento: datetime
    espera_s: int
    ultimo_error: str | None


class Conteo(BaseModel):
    hora: int
    cantidad: int


class ColaDemo(BaseModel):
    items: list[FilaCola]
    pausada: bool
    enviados_por_hora: list[Conteo]


class CorreoDemo(BaseModel):
    id: str
    de: str
    para: list[str]
    asunto: str
    resumen: str
    fecha: datetime
    adjuntos: int
    url: str


class EventoDemo(BaseModel):
    id: int
    hora: datetime
    tipo: str
    texto: str
    destacado: bool


# --- Backoffice de pedidos y SAP ----------------------------------------------------------------

class Hecho(BaseModel):
    ok: bool
    mensaje: str


class Contadores(BaseModel):
    pedidos_hoy: int
    por_aprobar: int
    solicitudes: int
    devoluciones: int
    pagos_por_validar: int


class SapBo(BaseModel):
    estado: Literal["en_linea", "lento", "caido"]
    latencia_ms: int | None
    en_cola: int
    ultima_respuesta: datetime | None


class ClienteCorto(BaseModel):
    id: str
    nombre: str
    codigo_sap: str
    tipo: str
    lista_precios: str
    vendedor: str


class CreditoPedido(BaseModel):
    limite: float
    saldo: float
    este_pedido: float
    exceso: float
    vencido: float
    facturas_vencidas: int


class PedidoBo(Pedido):
    cliente: ClienteCorto
    credito: CreditoPedido
    existencia_duarte: dict[str, int]
    nota: str | None
    motivo: str | None


class Aprobacion(BaseModel):
    pedido: str
    tienda: str
    ciudad: str
    vendedor: str
    canal: Canal
    recibido: datetime
    total: float
    limite: float
    saldo: float
    uso_pct: float
    vencidas: int
    vencido_monto: float
    alerta: str | None


class FilaBitacora(BaseModel):
    id: int
    hora: datetime
    pedido: str
    operacion: str
    documento: str | None
    intentos: int
    resultado: Literal["ok", "error"]
    mensaje: str


class Bitacora(BaseModel):
    enviados_hoy: int
    errores_hoy: int
    en_cola: int
    tiempo_medio_s: int | None
    items: list[FilaBitacora]


# --- Registro, clientes, usuarios y perfil ------------------------------------------------------

class VendedorCorto(BaseModel):
    nombre: str
    telefono: str
    ruta: str


class RncEncontrado(BaseModel):
    rnc: str
    razon_social: str
    estado_dgii: str
    direccion: str
    ciudad: str
    codigo_cliente: str
    vendedor: VendedorCorto
    ya_tiene_acceso: bool


class CodigoEnviado(BaseModel):
    solicitud: str
    codigo_enviado_a: str
    vence_en_seg: int
    reenviar_en_seg: int
    codigo_demo: str | None  # solo con la consola de la demo encendida


class PasoRegistro(BaseModel):
    paso: Literal["enviada", "dgii", "credito", "acceso"]
    fecha: datetime | None
    detalle: str


class EstadoRegistro(BaseModel):
    solicitud: str
    estado: Literal["codigo_pendiente", "en_revision", "aprobada", "rechazada"]
    tienda: str
    recibida: datetime
    vendedor: VendedorCorto
    historial: list[PasoRegistro]


class SolicitudBo(BaseModel):
    id: str
    nombre: str
    telefono: str
    correo: str | None
    canal: str
    fecha: datetime
    estado: str
    rnc: str
    rnc_verificado: bool
    razon_social: str
    codigo_cliente: str
    direccion: str
    usuario_nuevo: str


class ClienteFila(BaseModel):
    id: str
    nombre: str
    codigo_sap: str
    ciudad: str
    tipo: str
    lista_precios: str
    vendedor: str
    limite: float
    estado: Literal["activo", "bloqueado", "pendiente", "sin_acceso"]
    piloto: bool


class Clientes(BaseModel):
    total: int
    piloto: int
    solicitudes: int
    items: list[ClienteFila]


class UsuarioCorto(BaseModel):
    usuario: str
    nombre: str | None
    rol: str
    telefono: str | None
    activo: bool
    ultimo_acceso: datetime | None


class PedidoCorto(BaseModel):
    id: str
    recibido: datetime
    canal: str
    total: float
    estado: str


class FacturaAbierta(Factura):
    dias: int
    alerta: str | None


class Ficha(BaseModel):
    id: str
    nombre: str
    rnc: str
    codigo_sap: str
    direccion: str
    ciudad: str
    telefono: str
    tipo: str
    lista_precios: str
    piloto: bool
    bloqueada: bool
    estado: str
    credito: Credito
    vencido: float
    vendedor: VendedorCorto
    comision_pct: float
    usuarios: list[UsuarioCorto]
    ultimos_pedidos: list[PedidoCorto]
    facturas_abiertas: list[FacturaAbierta]


class Rol(BaseModel):
    rol: str
    nombre: str
    descripcion: str
    usuarios: int


class Usuarios(BaseModel):
    roles: list[Rol]
    items: list[UsuarioCorto]


class PerfilTienda(BaseModel):
    nombre: str
    rnc: str
    codigo_cliente: str
    tipo: str
    lista_precios: str
    direccion: str
    ciudad: str
    telefono: str
    usuarios: list[UsuarioCorto]
    vendedor: VendedorCorto


# --- Lo de la tienda: inicio, avisos, archivos, estado de cuenta --------------------------------

class TiendaInicio(BaseModel):
    id: str
    nombre: str
    ciudad: str
    codigo_cliente: str
    vendedor: VendedorCorto


class Frecuente(BaseModel):
    pieza: PiezaResumen
    frecuencia: str
    cantidad_habitual: int
    ultimo_hace_dias: int


class Alerta(BaseModel):
    factura: str
    fecha_bloqueo: date
    monto: float
    ya_bloquea: bool


class Inicio(BaseModel):
    tienda: TiendaInicio
    credito: Credito | None = None  # solo el dueño; si no, no viene
    ultimo_pedido: Pedido | None = None
    comprar_de_nuevo: list[PiezaResumen]
    frecuentes: list[Frecuente]
    alerta: Alerta | None = None
    notificaciones_sin_leer: int


class Opcion(BaseModel):
    id: str
    nombre: str
    detalle: str
    costo: float
    requiere_aprobacion: bool = False


class OpcionesPedido(BaseModel):
    entregas: list[Opcion]
    formas_pago: list[Opcion]


class NotificacionTienda(BaseModel):
    id: int
    tipo: str
    titulo: str
    texto: str
    fecha: datetime
    leida: bool
    ref: dict[str, str] | None


class SinLeer(BaseModel):
    sin_leer: int


class ArchivoSubido(BaseModel):
    url: str
    tipo: str
    bytes: int


class LineaFactura(BaseModel):
    pieza: PiezaResumen
    cantidad: int
    precio: float
    devolvible: int


class FacturaDetalle(Factura):
    pedido: str | None
    dias: int
    lineas: list[LineaFactura]


class Movimiento(BaseModel):
    fecha: date
    tipo: Literal["factura", "nota_credito", "pago"]
    documento: str
    debito: float
    credito: float


class EstadoDeCuenta(BaseModel):
    tienda: str
    mes: str
    nombre_mes: str
    movimientos: list[Movimiento]
    total_debitos: float
    total_creditos: float
    saldo_actual: float
    pdf: str


class DatosTransferencia(BaseModel):
    banco: str
    tipo_cuenta: str
    cuenta: str
    titular: str
    rnc: str


# --- Backoffice: pagos, devoluciones, reportes, catálogo de SAP ---------------------------------

class FacturaAAplicar(BaseModel):
    numero: str
    dias: int
    saldo: float


class PagoBo(Pago):
    tienda: str
    enviado_por: str
    comprobante_url: str | None
    saldo_facturas: float
    facturas_detalle: list[FacturaAAplicar]


class Pasarela(BaseModel):
    clave: str  # la regla que la enciende
    nombre: str
    activa: bool
    modo: str
    estado: str
    ultima_transaccion: datetime | None


class ConfigPagos(BaseModel):
    pasarelas: list[Pasarela]
    transferencias: bool
    cuenta: DatosTransferencia


class NotaPreview(BaseModel):
    subtotal: float
    itbis: float
    total: float
    factura: str


class DevolucionBo(Devolucion):
    tienda: str
    fecha_factura: date
    pieza: PiezaResumen
    cantidad_facturada: int
    nota_preview: NotaPreview


class TopProducto(BaseModel):
    codigo: str
    nombre: str
    monto: float
    unidades: int


class TopCliente(BaseModel):
    cliente: str
    pedidos: int
    venta: float
    canal: str


class PorHora(BaseModel):
    hora: int
    promedio: float
    fuera_de_horario: int


class Inactivo(BaseModel):
    cliente: str
    ultimo_pedido: datetime
    dias: int
    promedio_mes: float
    vendedor: str


class Reportes(BaseModel):
    periodo: str
    top_productos: list[TopProducto]
    top_clientes: list[TopCliente]
    pedidos_por_hora: list[PorHora]
    pct_fuera_de_horario: float
    clientes_inactivos: list[Inactivo]


class ArticuloSap(BaseModel):
    codigo: str
    nombre: str
    marca: str
    referencia: str
    vehiculo: str | None
    existencia: int
    foto: str | None


class CatalogoSap(BaseModel):
    total: int
    sincronizado: datetime
    items: list[ArticuloSap]


class AlmacenSap(BaseModel):
    almacen: str
    en_stock: int
    comprometido: int
    disponible: int


class PrecioLista(BaseModel):
    lista: str
    precio: float


class ArticuloSapDetalle(ArticuloSap):
    grupo: str
    almacenes: list[AlmacenSap]
    precios: list[PrecioLista]


# --- WhatsApp -----------------------------------------------------------------------------------

class BotonWa(BaseModel):
    id: str
    texto: str


class OpcionWa(BaseModel):
    id: str
    titulo: str
    detalle: str | None = None


class ListaWa(BaseModel):
    titulo: str
    boton: str
    opciones: list[OpcionWa]


class TarjetaWa(BaseModel):
    tipo: Literal["producto", "resumen", "pedido"]
    datos: dict


class EnlaceWa(BaseModel):
    url: str
    titulo: str


class RespuestaWa(BaseModel):
    texto: str
    botones: list[BotonWa] | None = None
    lista: ListaWa | None = None
    tarjeta: TarjetaWa | None = None
    enlace: EnlaceWa | None = None


class RespuestasWa(BaseModel):
    respuestas: list[RespuestaWa]


class MensajeWa(RespuestaWa):
    id: int
    de: Literal["cliente", "bot"]
    fecha: datetime



class Guardada(BaseModel):
    pieza: PiezaResumen
    cantidad: int


class Recuperacion(BaseModel):
    mensaje: str
    codigo_demo: str | None  # solo con la consola de la demo encendida



class TarjetaGuardada(BaseModel):
    id: str
    marca: str
    ultimos4: str
    vence: str
    titular: str | None



class Horario(BaseModel):
    dias: list[int]
    abre: int
    cierra: int
