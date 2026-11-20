"""Lee productos.json del sitio del Colt y lo convierte en piezas con vehículo y categoría.

En `ruta` el sitio mezcla marca, modelo, años, motor y sección, con varias formas:
  ["Mitsubishi", "Galant 1998-2003", "Motor: 2.5 Litros - 6A12", "Correas, Filtros y Cables"]
  ["Hyundai", "Accent", "Accent 2000-2005", "Motor: 1.3 Litros SOHC 12V", "Correas, ..."]
  ["Productos genericos", "Electricidad", "Baterias"]
"""

import json
import random
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

ALMACENES = ["Duarte", "Santiago"]

# id, nombre, ícono de paquetes/marca/iconos. El orden de PALABRAS decide: "filtro de aceite" es filtro.
CATEGORIAS = {
    "filtros": ("Filtros", "cat-filtro"),
    "enfriamiento": ("Enfriamiento", "cat-enfriamiento"),
    "aceites": ("Aceites y químicos", "cat-aceite"),
    "baterias": ("Baterías", "cat-bateria"),
    "encendido": ("Bujías y encendido", "cat-bujia"),
    "amortiguadores": ("Amortiguadores", "cat-amortiguador"),
    "frenos": ("Frenos", "cat-frenos"),
    "correas": ("Correas y distribución", "cat-correa"),
    "electrico": ("Eléctrico", "cat-electrico"),
    "carroceria": ("Escobillas y carrocería", "cat-carroceria"),
    "suspension": ("Suspensión", "cat-suspension"),
    "motor": ("Motor y transmisión", "cat-motor"),
}
PALABRAS = [
    ("filtros", ["filtro"]),
    ("enfriamiento", ["coolant", "radiador", "termostato", "bomba de agua", "anticongelante"]),
    ("aceites", ["aceite", "lubricante", "grasa", "aditivo", "limpiador", "sellador", "silicon",
                 "wd-40", "liquido", "eliminador"]),
    ("baterias", ["bateria"]),
    ("encendido", ["bujia", "coil"]),
    ("amortiguadores", ["amortiguador"]),
    ("frenos", ["banda", "pastilla", "freno", "disco"]),
    ("correas", ["correa", "tensor", "cadena", "deslizador", "guia"]),
    ("electrico", ["cable", "fusible", "bombillo"]),
    ("carroceria", ["escobilla"]),
    ("suspension", ["rotula", "terminal", "brazo", "buje", "meseta"]),
]
_DESCARTAR = ("certificado de regalo", "new product")
# "Galant 1998-2003", "Montero 1992-2000 DIESEL", "Tucson 04 (2004-2010)", "Endeavor 2003 - Adelante",
# "Santa Fe 2013"
_ANIOS = re.compile(r"\b(\d{4})(?:\s*-\s*(\d{4}|adelante))?\b", re.IGNORECASE)
_ANIO_ACTUAL = date.today().year


def sin_acentos(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if not unicodedata.combining(c))


@dataclass
class PiezaCatalogo:
    codigo: str
    nombre: str
    marca: str
    referencia: str
    precio: int
    categoria: str
    veh_marca: str | None = None
    veh_modelo: str | None = None
    anio_desde: int | None = None
    anio_hasta: int | None = None
    motor: str | None = None
    fotos: list[str] = field(default_factory=list)


def categoria(nombre: str, ruta: list[str]) -> str:
    texto = sin_acentos(nombre.lower())
    for cat, palabras in PALABRAS:
        if any(p in texto for p in palabras):
            return cat
    secciones = sin_acentos(" ".join(ruta).lower())
    if "tren delantero" in secciones or "tren trasero" in secciones or "suspension" in secciones:
        return "suspension"
    return "motor"


def vehiculo(ruta: list[str]) -> dict:
    if not ruta or ruta[0] == "Productos genericos":
        return {}
    v: dict = {"veh_marca": ruta[0]}
    for parte in ruta[1:]:
        if parte.startswith("Motor:"):
            v["motor"] = parte.removeprefix("Motor:").strip()
        elif m := _ANIOS.search(parte):
            v["veh_modelo"] = re.split(r"\s+\d", parte)[0].strip() or v.get("veh_modelo")
            hasta = m.group(2) or m.group(1)
            v["anio_desde"] = int(m.group(1))
            v["anio_hasta"] = _ANIO_ACTUAL if hasta.lower() == "adelante" else int(hasta)
        elif "veh_modelo" not in v:
            v["veh_modelo"] = parte
        if "motor" in v:
            break
    return v if v.get("veh_modelo") and v.get("anio_desde") else {}


def leer(path: Path) -> list[PiezaCatalogo]:
    piezas = []
    for p in json.loads(path.read_text(encoding="utf-8")):
        nombre = p["nombre"].strip()
        if p["precio_dop"] <= 0 or any(d in nombre.lower() for d in _DESCARTAR):
            continue
        piezas.append(PiezaCatalogo(
            codigo=p["sku"],
            nombre=nombre,
            marca=p["marca"].strip(),
            referencia=p["mpn"].strip(),
            precio=p["precio_dop"],
            categoria=categoria(nombre, p["ruta"]),
            fotos=[Path(f).name for f in p["imagenes"]],
            **vehiculo(p["ruta"]),
        ))
    return piezas


def existencias(codigo: str) -> dict[str, int]:
    """Cantidades por almacén. Semilla fija por código: siempre las mismas."""
    rng = random.Random(codigo)
    tirada = rng.random()
    if tirada < 0.10:
        return dict.fromkeys(ALMACENES, 0)
    if tirada < 0.30:
        return {"Duarte": rng.randint(1, 4), "Santiago": rng.randint(0, 1)}
    return {"Duarte": rng.randint(6, 40), "Santiago": rng.randint(0, 15)}
