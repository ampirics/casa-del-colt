import { useSyncExternalStore } from "react";
import type { StyleSpecification } from "maplibre-gl";

export type BaseMapa = "maptiler" | "openfreemap" | "contorno";

export const NOMBRE_BASE: Record<BaseMapa, string> = {
  maptiler: "MapTiler, con tu API key",
  openfreemap: "OpenFreeMap, sin API key",
  contorno: "contorno guardado, sin conexión",
};

export const LIMITES_RD: [[number, number], [number, number]] = [
  [-72.05, 17.5],
  [-68.25, 20.0],
];

const ESPERA_MS = 6000;
const CLAVE_LOCAL = "lcdc-bo-mapa-api-key";
const FORMA_API_KEY = /^[A-Za-z0-9_-]{8,64}$/;

const oyentes = new Set<() => void>();
let enMemoria = "";

function leer() {
  try {
    return localStorage.getItem(CLAVE_LOCAL) ?? "";
  } catch {
    return enMemoria;
  }
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  window.addEventListener("storage", oyente);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", oyente);
  };
}

export function guardarApiKey(apiKey: string) {
  enMemoria = apiKey;
  try {
    if (apiKey) localStorage.setItem(CLAVE_LOCAL, apiKey);
    else localStorage.removeItem(CLAVE_LOCAL);
  } catch {
    // Sin almacenamiento, la clave dura lo que dure la pestaña.
  }
  for (const oyente of oyentes) oyente();
}

/** `null` mientras no se sabe (en el servidor y en la primera pintada). */
export function useApiKeyMapa() {
  return useSyncExternalStore<string | null>(suscribir, leer, () => null);
}

const urlMapTiler = (apiKey: string) => `https://api.maptiler.com/maps/dataviz/style.json?key=${encodeURIComponent(apiKey)}`;
const URL_OPENFREEMAP = "https://tiles.openfreemap.org/styles/positron";

/** Devuelve el motivo por el que la clave no sirve, o `null` si MapTiler la acepta. */
export async function probarApiKey(apiKey: string): Promise<string | null> {
  if (!FORMA_API_KEY.test(apiKey)) return "La API key tiene de 8 a 64 letras, números, guiones o guiones bajos.";
  try {
    const respuesta = await fetch(urlMapTiler(apiKey), { signal: AbortSignal.timeout(ESPERA_MS) });
    if (respuesta.ok) return null;
    if (respuesta.status === 401 || respuesta.status === 403) return "MapTiler no aceptó la API key. Revisa que esté completa y que permita este dominio.";
    return `MapTiler respondió ${respuesta.status}. Intenta de nuevo en un momento.`;
  } catch {
    return "No hay conexión con MapTiler. La API key no se guardó.";
  }
}

function enEspanol(estilo: StyleSpecification): StyleSpecification {
  return {
    ...estilo,
    layers: estilo.layers.map((capa) => {
      if (capa.type !== "symbol" || !JSON.stringify(capa.layout?.["text-field"] ?? "").includes("name")) return capa;
      return { ...capa, layout: { ...capa.layout, "text-field": ["coalesce", ["get", "name:es"], ["get", "name"]] } };
    }),
  };
}

async function bajarEstilo(url: string, corte: AbortSignal) {
  const respuesta = await fetch(url, { signal: AbortSignal.any([corte, AbortSignal.timeout(ESPERA_MS)]) });
  if (!respuesta.ok) throw new Error(String(respuesta.status));
  return enEspanol((await respuesta.json()) as StyleSpecification);
}

export async function cargarBase(apiKey: string, corte: AbortSignal): Promise<{ base: BaseMapa; estilo: StyleSpecification }> {
  const opciones: [BaseMapa, string][] = [["openfreemap", URL_OPENFREEMAP]];
  if (apiKey) opciones.unshift(["maptiler", urlMapTiler(apiKey)]);
  for (const [base, url] of opciones) {
    try {
      return { base, estilo: await bajarEstilo(url, corte) };
    } catch {
      if (corte.aborted) break;
    }
  }
  return { base: "contorno", estilo: ESTILO_CONTORNO };
}

const CONTORNO: [number, number][] = [
  [-71.75, 19.71], [-71.45, 19.89], [-71.0, 19.93], [-70.69, 19.8], [-70.4, 19.75],
  [-70.02, 19.67], [-69.9, 19.42], [-69.7, 19.33], [-69.33, 19.32], [-69.16, 19.28],
  [-69.22, 19.18], [-69.62, 19.11], [-69.42, 19.02], [-69.0, 19.0], [-68.72, 18.95],
  [-68.42, 18.72], [-68.33, 18.58], [-68.47, 18.36], [-68.72, 18.2], [-68.95, 18.4],
  [-69.3, 18.43], [-69.62, 18.44], [-69.9, 18.47], [-70.15, 18.24], [-70.5, 18.2],
  [-70.72, 18.4], [-70.98, 18.3], [-71.08, 18.2], [-71.07, 17.9], [-71.4, 17.61],
  [-71.63, 17.82], [-71.77, 18.04], [-71.72, 18.32], [-71.95, 18.62], [-71.72, 18.72],
  [-71.75, 19.05], [-71.63, 19.22], [-71.78, 19.48],
];

const ESTILO_CONTORNO: StyleSpecification = {
  version: 8,
  sources: {
    pais: {
      type: "geojson",
      data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...CONTORNO, CONTORNO[0]]] } },
    },
  },
  layers: [
    { id: "fondo", type: "background", paint: { "background-color": "#F2F2F2" } },
    { id: "pais", type: "fill", source: "pais", paint: { "fill-color": "#FFFFFF" } },
    { id: "borde", type: "line", source: "pais", paint: { "line-color": "#111111", "line-width": 1.5 } },
  ],
};
