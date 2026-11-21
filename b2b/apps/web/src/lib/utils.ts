import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas));
}

export function esperar(ms: number) {
  return new Promise<void>((resolver) => setTimeout(resolver, ms));
}

export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? "")
    .join("");
}

export function minusculaInicial(texto: string) {
  return texto.charAt(0).toLowerCase() + texto.slice(1);
}
