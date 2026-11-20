import { catalogo, enDuarte, existencia, nombreCorto, urlFoto, type PiezaCatalogo } from "@/datos/catalogo";

function normalizar(texto: string) {
  return texto.toUpperCase().replace(/[\s\-.]/g, "");
}

const VEHICULOS = catalogo.filter((p) => p.ruta[0] && p.ruta[0] !== "Productos genericos" && p.ruta[1]);

export const MARCAS = [...new Set(VEHICULOS.map((p) => p.ruta[0]))].sort();

function partir(grupo: string) {
  const i = grupo.search(/\b(19|20)\d{2}\b/);
  if (i <= 0) return { modelo: grupo.trim(), anios: "Todos los años" };
  return { modelo: grupo.slice(0, i).trim(), anios: grupo.slice(i).trim() };
}

export function modelos(marca: string) {
  const lista = VEHICULOS.filter((p) => p.ruta[0] === marca).map((p) => partir(p.ruta[1]).modelo);
  const conteo = new Map<string, number>();
  for (const m of lista) conteo.set(m, (conteo.get(m) ?? 0) + 1);
  return [...conteo.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([modelo, n]) => ({ modelo, piezas: n }));
}

export function anios(marca: string, modelo: string) {
  const grupos = new Map<string, number>();
  for (const p of VEHICULOS.filter((x) => x.ruta[0] === marca && partir(x.ruta[1]).modelo === modelo)) {
    grupos.set(p.ruta[1], (grupos.get(p.ruta[1]) ?? 0) + 1);
  }
  return [...grupos.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([grupo, n]) => ({ grupo, anios: partir(grupo).anios, piezas: n }));
}

export interface GrupoPiezas {
  nombre: string;
  piezas: PiezaCatalogo[];
}

export function piezasDe(marca: string, grupo: string): GrupoPiezas[] {
  const mapa = new Map<string, PiezaCatalogo[]>();
  for (const p of VEHICULOS.filter((x) => x.ruta[0] === marca && x.ruta[1] === grupo)) {
    const nombre = nombreCorto(p);
    mapa.set(nombre, [...(mapa.get(nombre) ?? []), p]);
  }
  return [...mapa.entries()]
    .map(([nombre, piezas]) => ({ nombre, piezas: piezas.sort((a, b) => a.precio - b.precio) }))
    .sort((a, b) => b.piezas.length - a.piezas.length || a.nombre.localeCompare(b.nombre))
    .slice(0, 10);
}

export function detalleGrupo(g: GrupoPiezas) {
  const conExistencia = g.piezas.filter((p) => existencia(p.codigo) !== "sin");
  if (!conExistencia.length) return "Sin existencia · por confirmar";
  const minimo = Math.min(...conExistencia.map((p) => p.precio));
  return g.piezas.length === 1 ? `1 opción · RD$ ${minimo.toLocaleString("en-US")}` : `${g.piezas.length} opciones desde RD$ ${minimo.toLocaleString("en-US")}`;
}

export function buscarPorCodigo(texto: string): PiezaCatalogo[] {
  const q = normalizar(texto);
  if (q.length < 3) return [];
  const exacta = catalogo.find((p) => normalizar(p.codigo) === q) ?? catalogo.find((p) => normalizar(p.referencia) === q);
  if (!exacta) return [];
  const ref = normalizar(exacta.referencia);
  const alternativas = ref ? catalogo.filter((p) => normalizar(p.referencia) === ref) : [exacta];
  return [exacta, ...alternativas.filter((p) => p.codigo !== exacta.codigo)].sort((a, b) => (a.codigo === exacta.codigo ? -1 : b.codigo === exacta.codigo ? 1 : a.precio - b.precio)).slice(0, 3);
}

export function textoExistencia(codigo: string) {
  const tipo = existencia(codigo);
  const duarte = enDuarte(codigo);
  if (tipo === "sin") return { texto: "Sin existencia · por confirmar", tono: "neutro" as const };
  if (duarte <= 5) return { texto: `Solo quedan ${duarte}`, tono: "alerta" as const };
  return { texto: `Disponible · ${duarte}`, tono: "ok" as const };
}

export function fotoDe(piezas: PiezaCatalogo[]) {
  return urlFoto(piezas.find((p) => p.foto)?.foto ?? null);
}

export const SUGERENCIAS_CODIGO = ["LC201115", "SP1142", "MD620563"];
