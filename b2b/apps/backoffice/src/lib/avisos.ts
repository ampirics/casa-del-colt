import { useSyncExternalStore } from "react";

export interface Aviso {
  id: number;
  titulo: string;
  descripcion?: string;
  accion?: { label: string; onClick: () => void };
}

const DURACION_MS = 5200;
const VACIO: Aviso[] = [];

let avisos: Aviso[] = VACIO;
let siguiente = 1;
const oyentes = new Set<() => void>();

function emitir() {
  for (const oyente of oyentes) oyente();
}

export function cerrarAviso(id: number) {
  avisos = avisos.filter((a) => a.id !== id);
  emitir();
}

export function toast(titulo: string, opciones?: { description?: string; action?: { label: string; onClick: () => void } }) {
  const aviso: Aviso = { id: siguiente++, titulo, descripcion: opciones?.description, accion: opciones?.action };
  avisos = [aviso, ...avisos].slice(0, 2);
  emitir();
  setTimeout(() => cerrarAviso(aviso.id), DURACION_MS);
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function useAvisos() {
  return useSyncExternalStore(
    suscribir,
    () => avisos,
    () => VACIO,
  );
}

export const DURACION_AVISO_MS = DURACION_MS;
