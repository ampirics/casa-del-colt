"""Tablas de la base. Imitan lo que SAP B1 guarda; SAP sigue siendo la única fuente."""

from datetime import date
from decimal import Decimal

from sqlalchemy import JSON, ForeignKey, Numeric, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

Dinero = Numeric(12, 2)


class Base(DeclarativeBase):
    pass


class Tienda(Base):
    __tablename__ = "tiendas"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    nombre: Mapped[str]
    ciudad: Mapped[str]
    limite: Mapped[Decimal] = mapped_column(Dinero)
    usado: Mapped[Decimal] = mapped_column(Dinero)
    plazo_dias: Mapped[int]
    bloqueada: Mapped[bool]


class Usuario(Base):
    __tablename__ = "usuarios"

    usuario: Mapped[str] = mapped_column(String(120), primary_key=True)
    clave_hash: Mapped[str]
    rol: Mapped[str] = mapped_column(String(40))
    tienda_id: Mapped[str | None] = mapped_column(ForeignKey("tiendas.id"))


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


class Factura(Base):
    __tablename__ = "facturas"

    numero: Mapped[str] = mapped_column(String(20), primary_key=True)
    tienda_id: Mapped[str] = mapped_column(ForeignKey("tiendas.id"), index=True)
    tipo: Mapped[str] = mapped_column(String(20))
    fecha: Mapped[date]
    vence: Mapped[date]
    monto: Mapped[Decimal] = mapped_column(Dinero)
    saldo: Mapped[Decimal] = mapped_column(Dinero)


class Regla(Base):
    __tablename__ = "reglas"

    clave: Mapped[str] = mapped_column(String(60), primary_key=True)
    nombre: Mapped[str]
    descripcion: Mapped[str]
    opciones: Mapped[list[str]] = mapped_column(JSON)
    valor: Mapped[str]
    dias: Mapped[int | None]
