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
for (const archivo of ["tiendas.json", "cuentas.json", "vendedores.json"]) {
  cpSync(join(datos, archivo), join(generado, archivo));
}

mkdirSync(join(app, "public", "mapa"), { recursive: true });
cpSync(join(app, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"), join(app, "public", "mapa", "maplibre-gl-worker.mjs"));

const iconos = {};
for (const archivo of readdirSync(join(marca, "iconos"))) {
  if (!archivo.endsWith(".svg") || archivo.startsWith("_")) continue;
  const svg = readFileSync(join(marca, "iconos", archivo), "utf8");
  const interior = svg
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

const productos = JSON.parse(readFileSync(catalogo, "utf8"));
const piezas = productos.map((p) => ({
  codigo: p.sku,
  nombre: p.nombre,
  marca: p.marca,
  referencia: p.mpn,
  precio: p.precio_dop,
  ruta: p.ruta,
  foto: p.imagenes[0] ? p.imagenes[0].split("/").pop() : null,
}));
writeFileSync(join(generado, "catalogo.json"), JSON.stringify(piezas));

console.log(`sincronizar: ${piezas.length} piezas, ${Object.keys(iconos).length} íconos, tiendas, cuentas y vendedores`);
