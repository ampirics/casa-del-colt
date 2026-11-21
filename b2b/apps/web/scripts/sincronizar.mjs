// Copia marca y datos a la app y prepara el catálogo para la fuente local.
// La categoría y el vehículo se derivan igual que en servicios/api (lcdc_api/catalogo.py).
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const b2b = resolve(app, "..", "..");
const marca = process.env.MARCA_DIR ?? join(b2b, "paquetes", "marca");
const datos = process.env.DATOS_DIR ?? join(b2b, "datos");
const catalogo = process.env.CATALOGO_JSON ?? join(b2b, "..", "frontend", "assets", "colt", "productos.json");

const generado = join(app, "src", "datos", "generado");
mkdirSync(generado, { recursive: true });
mkdirSync(join(app, "public", "marca"), { recursive: true });

cpSync(join(marca, "logo-casa-del-colt.png"), join(app, "public", "marca", "logo-casa-del-colt.png"));
for (const archivo of ["tiendas.json", "cuentas.json"]) cpSync(join(datos, archivo), join(generado, archivo));

const iconos = {};
for (const archivo of readdirSync(join(marca, "iconos"))) {
  if (!archivo.endsWith(".svg") || archivo.startsWith("_")) continue;
  const interior = readFileSync(join(marca, "iconos", archivo), "utf8")
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/#111111/g, "currentColor")
    .replace('<g stroke="#ED1821"', '<g class="lineas" stroke="#ED1821"');
  iconos[archivo.replace(".svg", "")] = interior;
}
writeFileSync(
  join(generado, "iconos.ts"),
  `export const iconos = ${JSON.stringify(iconos, null, 2)} as const;\n\nexport type NombreIcono = keyof typeof iconos;\n`,
);

const PALABRAS = [
  ["filtros", ["filtro"]],
  ["enfriamiento", ["coolant", "radiador", "termostato", "bomba de agua", "anticongelante"]],
  ["aceites", ["aceite", "lubricante", "grasa", "aditivo", "limpiador", "sellador", "silicon", "wd-40", "liquido", "eliminador"]],
  ["baterias", ["bateria"]],
  ["encendido", ["bujia", "coil"]],
  ["amortiguadores", ["amortiguador"]],
  ["frenos", ["banda", "pastilla", "freno", "disco"]],
  ["correas", ["correa", "tensor", "cadena", "deslizador", "guia"]],
  ["electrico", ["cable", "fusible", "bombillo"]],
  ["carroceria", ["escobilla"]],
  ["suspension", ["rotula", "terminal", "brazo", "buje", "meseta"]],
];
const sinAcentos = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");
const ANIO_ACTUAL = new Date().getFullYear();

function categoria(nombre, ruta) {
  const texto = sinAcentos(nombre.toLowerCase());
  for (const [cat, palabras] of PALABRAS) if (palabras.some((p) => texto.includes(p))) return cat;
  const secciones = sinAcentos(ruta.join(" ").toLowerCase());
  if (["tren delantero", "tren trasero", "suspension"].some((s) => secciones.includes(s))) return "suspension";
  return "motor";
}

function vehiculo(ruta) {
  if (!ruta.length || ruta[0] === "Productos genericos") return {};
  const v = { veh_marca: ruta[0] };
  for (const parte of ruta.slice(1)) {
    const m = parte.match(/\b(\d{4})(?:\s*-\s*(\d{4}|adelante))?\b/i);
    if (parte.startsWith("Motor:")) v.motor = parte.slice(6).trim();
    else if (m) {
      v.veh_modelo = parte.split(/\s+\d/)[0].trim() || v.veh_modelo;
      const hasta = m[2] ?? m[1];
      v.anio_desde = Number(m[1]);
      v.anio_hasta = hasta.toLowerCase() === "adelante" ? ANIO_ACTUAL : Number(hasta);
    } else if (!v.veh_modelo) v.veh_modelo = parte;
    if (v.motor) break;
  }
  return v.veh_modelo && v.anio_desde ? v : {};
}

const piezas = [];
for (const p of JSON.parse(readFileSync(catalogo, "utf8"))) {
  const nombre = p.nombre.trim();
  if (p.precio_dop <= 0 || ["certificado de regalo", "new product"].some((d) => nombre.toLowerCase().includes(d))) continue;
  piezas.push({
    codigo: p.sku,
    nombre,
    marca: p.marca.trim(),
    referencia: p.mpn.trim(),
    precio: p.precio_dop,
    categoria: categoria(nombre, p.ruta),
    fotos: p.imagenes.map((f) => f.split("/").pop()),
    ...vehiculo(p.ruta),
  });
}
writeFileSync(join(generado, "catalogo.json"), JSON.stringify(piezas));

console.log(`sincronizar: ${piezas.length} piezas, ${Object.keys(iconos).length} íconos, tiendas y cuentas`);
