import piezas from "./generado/catalogo.json";
import type { Existencia, PiezaResumen } from "@/lib/contrato";
import type { NombreIcono } from "./generado/iconos";

export interface PiezaCatalogo {
  codigo: string;
  nombre: string;
  marca: string;
  referencia: string;
  precio: number;
  ruta: string[];
  foto: string | null;
}

export const catalogo = piezas as PiezaCatalogo[];

const porCodigo = new Map(catalogo.map((p) => [p.codigo, p]));

export function buscarPieza(codigo: string) {
  return porCodigo.get(codigo) ?? null;
}

export function pieza(codigo: string) {
  const encontrada = porCodigo.get(codigo);
  if (!encontrada) throw new Error(`La pieza ${codigo} no está en el catálogo`);
  return encontrada;
}

export const FOTOS_URL = process.env.NEXT_PUBLIC_FOTOS_URL ?? "http://localhost:4180";

export function urlFoto(foto: string | null) {
  return foto ? `${FOTOS_URL}/productos/${foto}` : null;
}

export const ALMACENES = ["Duarte", "Peña Batlle", "Ovando"] as const;

export function semilla(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function azar(base: number) {
  let estado = base >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIJAS: Record<string, [number, number, number]> = {
  LC300248: [0, 0, 0],
  IM100503: [0, 0, 0],
  LC217989: [0, 0, 0],
  LC105131: [11, 0, 2],
  IM100580: [24, 0, 0],
  LC201115: [42, 6, 3],
  IM000290: [46, 12, 8],
  IM100551: [120, 30, 0],
  LC100368: [9, 4, 2],
};

export interface ExistenciaAlmacen {
  almacen: (typeof ALMACENES)[number];
  disponible: number;
  comprometido: number;
}

export function existencias(codigo: string): ExistenciaAlmacen[] {
  const fija = FIJAS[codigo];
  const r = azar(semilla(`existencia-${codigo}`));
  const valores = fija ?? (() => {
    const tirada = r();
    if (tirada < 0.08) return [0, 0, 0];
    if (tirada < 0.24) return [1 + Math.floor(r() * 5), Math.floor(r() * 2), 0];
    return [8 + Math.floor(r() * 46), Math.floor(r() * 12), Math.floor(r() * 6)];
  })();
  return ALMACENES.map((almacen, i) => ({
    almacen,
    disponible: valores[i],
    comprometido: i === 0 && valores[i] > 0 ? Math.floor(r() * Math.min(6, valores[i])) : 0,
  }));
}

export function enDuarte(codigo: string) {
  return existencias(codigo)[0].disponible;
}

export function existencia(codigo: string): Existencia {
  const total = existencias(codigo).reduce((suma, e) => suma + e.disponible, 0);
  if (total === 0) return "sin";
  if (enDuarte(codigo) <= 5) return "pocas";
  return "disponible";
}

export function nombreCorto(p: PiezaCatalogo) {
  const sinMarca = p.nombre.replace(/\s+-\s+[^-]+$/, "");
  const sinReferencia = p.referencia ? sinMarca.replace(p.referencia, "") : sinMarca;
  return sinReferencia.replace(/\s{2,}/g, " ").trim();
}

export function vehiculo(p: PiezaCatalogo) {
  if (!p.ruta.length || p.ruta[0] === "Productos genericos") return "Genérico";
  const [marca, modelo] = p.ruta;
  if (!modelo) return marca;
  return modelo.toLowerCase().startsWith(marca.toLowerCase()) ? modelo : `${marca} ${modelo}`;
}

export function categoria(p: PiezaCatalogo): NombreIcono {
  const n = p.nombre.toLowerCase();
  if (n.includes("amortiguador")) return "cat-amortiguador";
  if (n.includes("banda") || n.includes("freno") || n.includes("disco")) return "cat-frenos";
  if (n.includes("filtro")) return "cat-filtro";
  if (n.includes("correa") || n.includes("tensor")) return "cat-correa";
  if (n.includes("bateria") || n.includes("batería")) return "cat-bateria";
  if (n.includes("buj") || n.includes("coil")) return "cat-bujia";
  if (n.includes("aceite") || n.includes("aditivo") || n.includes("lubric")) return "cat-aceite";
  if (n.includes("radiador") || n.includes("termostato") || n.includes("refrigerante")) return "cat-enfriamiento";
  if (n.includes("terminal") || n.includes("rotula") || n.includes("rótula") || n.includes("buje")) return "cat-suspension";
  if (n.includes("bombillo") || n.includes("sensor") || n.includes("relay") || n.includes("fusible")) return "cat-electrico";
  if (n.includes("espejo") || n.includes("faro") || n.includes("escobilla")) return "cat-carroceria";
  return "cat-motor";
}

export function resumen(codigo: string): PiezaResumen {
  const p = pieza(codigo);
  return {
    codigo: p.codigo,
    nombre: p.nombre,
    marca: p.marca,
    referencia: p.referencia,
    precio: p.precio,
    existencia: existencia(codigo),
    foto: urlFoto(p.foto),
  };
}
