"""Formas de respuesta. Copiadas de paquetes/contrato/openapi.yaml; las pruebas validan contra ese archivo."""

from datetime import date
from typing import Literal

from pydantic import BaseModel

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


class Regla(BaseModel):
    clave: str
    nombre: str
    descripcion: str
    opciones: list[str]
    valor: str
    dias: int | None
