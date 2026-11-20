import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, "..", "..", "..", "..");
const productos = JSON.parse(readFileSync(join(raiz, "frontend/assets/colt/productos.json"), "utf8"));

const hash = (s) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
const sinAcentos = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const reglas = [
  ["amortiguador", /amortiguador/],
  ["frenos", /freno|disco|zapata|caliper|mordaza/],
  ["filtro", /filtro/],
  ["bujia", /bujia/],
  ["bateria", /bateria/],
  ["correa", /correa|tensor|polea/],
  ["enfriamiento", /radiador|bomba de agua|termostato|enfriamiento|coolant|refrigerante|abanico|manguera/],
  ["aceite", /aceite|quimico|lubricante|grasa|aditivo|liquido/],
  ["suspension", /rotula|terminal|buje|bieleta|tren delantero|tren trasero|suspension|barra|cremallera|rodamiento|rolinera|punta de eje|muneco/],
  ["electrico", /electric|bombillo|sensor|bobina|alternador|arranque|fusible|relay|switch|bocina|luz/],
  ["carroceria", /carroceria|escobilla|espejo|farol|parachoque|guardalodo|cristal|manecilla|moldura/],
  ["motor", /motor|junta|empaque|piston|valvula|carter|soporte|embrague|clutch|transmision|sello|retenedora|reten/],
];
const categoria = (p) => {
  const nombre = sinAcentos(p.nombre);
  for (const [c, r] of reglas) if (r.test(nombre)) return c;
  const sistema = sinAcentos(p.ruta[p.ruta.length - 1] || "");
  if (/tren|suspension/.test(sistema)) return "suspension";
  if (/electric/.test(sistema)) return "electrico";
  if (/quimico/.test(sistema)) return "aceite";
  if (/carroceria|escobilla/.test(sistema)) return "carroceria";
  if (/enfriamiento/.test(sistema)) return "enfriamiento";
  return "motor";
};

const almacenes = ["Duarte", "Peña Batlle", "Ovando"];
const piezas = productos.filter((p) => !/certificado de regalo/i.test(p.nombre)).map((p) => {
  const h = hash(p.sku);
  const tipo = h % 10;
  const base = tipo === 0 ? 0 : tipo <= 2 ? 1 + (h % 4) : 6 + (h % 40);
  const existencias = almacenes.map((a, i) => {
    if (base === 0) return { almacen: a, cantidad: 0 };
    const parte = i === 0 ? Math.ceil(base * 0.6) : i === 1 ? Math.floor(base * 0.3) : Math.floor(base * 0.1);
    return { almacen: a, cantidad: parte };
  });
  const generico = !p.ruta[0] || p.ruta[0] === "Productos genericos";
  const nombre = p.nombre.replace(/\s+/g, " ").trim();
  const marca = p.marca === "N/A" ? "" : p.marca;
  const base_nombre = sinAcentos(nombre)
    .replace(new RegExp("\\s*-?\\s*" + sinAcentos(marca).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$"), "")
    .replace(sinAcentos(p.mpn || "\u0000"), "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return {
    codigo: p.sku,
    nombre,
    marca,
    referencia: p.mpn || "",
    precio: p.precio_dop,
    categoria: categoria(p),
    foto: p.imagenes[0] ? p.imagenes[0].replace("assets/colt/", "") : null,
    fotos: p.imagenes.map((i) => i.replace("assets/colt/", "")),
    vehiculo: generico ? null : { marca: p.ruta[0], modelo: p.ruta[1] || "", motor: (p.ruta[2] || "").replace(/^Motor:\s*/, "") },
    sistema: p.ruta[generico ? 1 : 3] || p.ruta[p.ruta.length - 1] || "",
    grupo: generico ? "g|" + p.sku : p.ruta.slice(0, 3).join("|") + "|" + base_nombre,
    existencias,
  };
});

writeFileSync(join(aqui, "..", "src/datos/catalogo.json"), JSON.stringify(piezas));

const dirIconos = join(raiz, "b2b/paquetes/marca/iconos");
const iconos = {};
for (const f of readdirSync(dirIconos).sort()) {
  if (!f.endsWith(".svg") || f.startsWith("_")) continue;
  iconos[f.replace(".svg", "")] = readFileSync(join(dirIconos, f), "utf8").trim();
}
const cuerpo = (trazos) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><g stroke="#ED1821" stroke-width="1.6" stroke-linecap="round"><path d="M1 11h4.5M2.5 16h4M1 21h3"/></g><g transform="translate(4.4 0) skewX(-9)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${trazos}</g></svg>`;
const simple = (trazos) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><g stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${trazos}</g></svg>`;
iconos["nav-asistente"] = cuerpo(
  `<g stroke="#111111"><path d="M15 5c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z"/></g><g stroke="#ED1821"><path d="M24 21v6M21 24h6"/></g>`
);
iconos["nav-atras"] = simple(`<g stroke="#111111"><path d="M19 7l-9 9 9 9"/></g>`);
iconos["nav-cerrar"] = simple(`<g stroke="#111111"><path d="M9 9l14 14M23 9L9 23"/></g>`);
iconos["nav-mas"] = simple(`<g stroke="#111111"><path d="M16 8v16M8 16h16"/></g>`);
iconos["nav-menos"] = simple(`<g stroke="#111111"><path d="M8 16h16"/></g>`);
iconos["nav-papelera"] = simple(`<g stroke="#111111"><path d="M8 10h16M13 10V7h6v3M10 10l1 15h10l1-15"/></g><g stroke="#ED1821"><path d="M14 14v7M18 14v7"/></g>`);
iconos["nav-flecha"] = simple(`<g stroke="#111111"><path d="M13 7l9 9-9 9"/></g>`);
iconos["nav-camara"] = cuerpo(`<g stroke="#111111"><path d="M6 11h5l2-3h6l2 3h5v14H6z"/></g><g stroke="#ED1821"><circle cx="16" cy="18" r="4" fill="none"/></g>`);
iconos["nav-sin-conexion"] = cuerpo(`<g stroke="#111111"><path d="M6 13c6-6 14-6 20 0M10 17.5c4-4 8-4 12 0"/><circle cx="16" cy="22.5" r="1.4" fill="none"/></g><g stroke="#ED1821"><path d="M7 26L25 6"/></g>`);
writeFileSync(
  join(aqui, "..", "src/datos/iconos.ts"),
  "export const iconos = " + JSON.stringify(iconos, null, 2) + " as const;\n\nexport type NombreIcono = keyof typeof iconos;\n"
);
const porCat = {};
for (const p of piezas) porCat[p.categoria] = (porCat[p.categoria] || 0) + 1;
console.log(piezas.length, "piezas", Object.keys(iconos).length, "iconos", porCat);
const grupos = {};
for (const p of piezas) (grupos[p.grupo] ||= []).push(p.marca);
console.log("grupos con alternativas:", Object.values(grupos).filter((g) => g.length > 1).length);
