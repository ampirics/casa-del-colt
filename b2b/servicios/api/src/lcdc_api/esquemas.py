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


class Devolucion(BaseModel):
    id: str
    factura: str
    codigo: str
    cantidad: int
    motivo: str
    estado: Literal["recibida", "en_revision", "nota_emitida", "rechazada"]
    nota_credito: str | None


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
