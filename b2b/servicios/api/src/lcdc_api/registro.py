"""Registro de tiendas (MOV-02 a MOV-05, WEB-02, SIM-WA-01): RNC, código por WhatsApp y revisión del Colt.

Solo se registra un socio de negocio que ya existe en SAP con ese RNC. El código de 6 dígitos "se envía por
WhatsApp": en la demo queda en el registro de eventos y, con la consola encendida, también en la respuesta.
"""

import json
import secrets
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import eventos, notificaciones, reloj
from lcdc_api.auth import hash_clave
from lcdc_api.config import get_settings
from lcdc_api.modelos import Regla, Solicitud, Tienda, Usuario
from lcdc_api.pedidos import ErrorPedido

VIGENCIA = timedelta(minutes=5)
REENVIO = timedelta(seconds=60)
MAX_INTENTOS = 5


def solo_digitos(texto: str) -> str:
    return "".join(c for c in texto if c.isdigit())


def rnc_bonito(rnc: str) -> str:
    return f"{rnc[0]}-{rnc[1:3]}-{rnc[3:8]}-{rnc[8]}" if len(rnc) == 9 else rnc


def telefono_oculto(t: str) -> str:
    return f"{t[:3]}-•••-{t[-4:]}"


async def buscar_rnc(db: AsyncSession, rnc: str) -> Tienda:
    t = await db.scalar(select(Tienda).where(Tienda.rnc == solo_digitos(rnc)))
    if t is None:
        raise ErrorPedido(404, "No encontramos ese RNC entre los clientes del Colt")
    return t


def _nuevo_codigo(s: Solicitud) -> None:
    s.codigo = f"{secrets.randbelow(10**6):06d}"
    s.codigo_vence = reloj.ahora() + VIGENCIA
    s.intentos = 0


def _enviar_codigo(db: AsyncSession, s: Solicitud) -> None:
    eventos.registrar(db, "registro", f"Código {s.codigo} enviado por WhatsApp a {telefono_oculto(s.telefono)} "
                                      f"({s.id})", destacado=True)


async def solicitar(db: AsyncSession, rnc: str, nombre: str, telefono: str, correo: str | None,
                    canal: str) -> Solicitud:
    t = await buscar_rnc(db, rnc)
    telefono = solo_digitos(telefono)
    if len(telefono) != 10:
        raise ErrorPedido(422, "El WhatsApp tiene que tener 10 dígitos")
    s = Solicitud(rnc=t.rnc, tienda_id=t.id, nombre=nombre.strip(), telefono=telefono,
                  correo=correo.strip().lower() if correo else None, canal=canal, estado="codigo_pendiente",
                  creada=reloj.ahora(), codigo="", codigo_vence=reloj.ahora())
    _nuevo_codigo(s)
    db.add(s)
    await db.flush()
    _enviar_codigo(db, s)
    return s


async def una(db: AsyncSession, id_: str) -> Solicitud:
    numero = int(id_.removeprefix("SR-")) if id_.startswith("SR-") and id_[3:].isdigit() else 0
    s = await db.get(Solicitud, numero)
    if s is None:
        raise ErrorPedido(404, "No existe esa solicitud")
    return s


def reenviar(db: AsyncSession, s: Solicitud) -> None:
    if s.estado != "codigo_pendiente":
        raise ErrorPedido(409, "Esa solicitud ya no espera código")
    if reloj.ahora() < s.codigo_vence - VIGENCIA + REENVIO:
        raise ErrorPedido(429, "Espera un minuto para pedir otro código")
    _nuevo_codigo(s)
    _enviar_codigo(db, s)


async def verificar(db: AsyncSession, s: Solicitud, codigo: str) -> None:
    if s.estado != "codigo_pendiente":
        raise ErrorPedido(409, "Esa solicitud ya no espera código")
    if s.intentos >= MAX_INTENTOS:
        raise ErrorPedido(429, "Demasiados intentos; pide otro código")
    if reloj.ahora() > s.codigo_vence:
        raise ErrorPedido(410, "El código venció; pide otro")
    if solo_digitos(codigo) != s.codigo:
        s.intentos += 1
        await db.commit()
        raise ErrorPedido(400, "Ese código no es")
    s.estado = "en_revision"
    t = await db.get(Tienda, s.tienda_id)
    eventos.registrar(db, "registro", f"{t.nombre} verificó su WhatsApp: solicitud {s.id} en revisión")
    if (await db.get(Regla, "alta_de_clientes")).valor == "automatica":
        await aprobar(db, s, None, {})


def _clave_demo() -> str:
    return json.loads((get_settings().DATOS_DIR / "cuentas.json").read_text(encoding="utf-8"))["clave_demo"]


async def aprobar(db: AsyncSession, s: Solicitud, revisor: str | None, cambios: dict) -> Usuario:
    """Crea el acceso: dueño si la tienda no tiene, comprador si ya tiene. La tienda entra a la lista blanca."""
    t = await db.get(Tienda, s.tienda_id)
    for campo in ("tipo", "lista_precios", "vendedor", "limite"):
        if cambios.get(campo) is not None:
            setattr(t, campo, cambios[campo])
    t.piloto = cambios.get("piloto", True)
    hay_dueno = await db.scalar(select(Usuario.usuario).where(Usuario.tienda_id == t.id,
                                                              Usuario.rol == "tienda-dueno").limit(1))
    usuario = s.correo or f"{s.telefono}@{t.id}.demo"
    u = await db.get(Usuario, usuario)
    if u is None:
        # shortcut: el acceso nuevo usa la clave de la demo; con correo real se mandaría un enlace para crearla.
        u = Usuario(usuario=usuario, clave_hash=hash_clave(_clave_demo()),
                    rol="tienda-comprador" if hay_dueno else "tienda-dueno", tienda_id=t.id, nombre=s.nombre,
                    telefono=s.telefono)
        db.add(u)
    s.estado, s.revisada, s.usuario = "aprobada", reloj.ahora(), usuario
    notificaciones.avisar(db, t.id, "acceso", "Acceso habilitado", f"{s.nombre} ya puede pedir en la plataforma.")
    eventos.registrar(db, "registro", f"Solicitud {s.id} de {t.nombre} aprobada"
                                      + (f" por {revisor}" if revisor else " sola (alta automática)")
                                      + f"; WhatsApp a {telefono_oculto(s.telefono)}: acceso listo", destacado=True)
    return u


def rechazar(db: AsyncSession, s: Solicitud, revisor: str, motivo: str | None) -> None:
    if s.estado != "en_revision":
        raise ErrorPedido(409, "Esa solicitud no está en revisión")
    s.estado, s.revisada, s.motivo = "rechazada", reloj.ahora(), motivo
    eventos.registrar(db, "registro", f"Solicitud {s.id} rechazada por {revisor}" + (f": {motivo}" if motivo else ""))
