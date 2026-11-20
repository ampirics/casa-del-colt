import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tono = "exito" | "aviso" | "info" | "alerta" | "neutro" | "solido" | "rojo";

const TONOS: Record<Tono, string> = {
  exito: "bg-exito-suave text-exito",
  aviso: "bg-aviso-suave text-aviso",
  info: "bg-info-suave text-info",
  alerta: "bg-rojo-suave text-rojo-oscuro",
  neutro: "bg-[#ECECEC] text-[#2E2E2E]",
  solido: "bg-tinta text-white",
  rojo: "bg-rojo-fuerte text-white",
};

export function Insignia({ tono = "neutro", children, className, punto = true }: { tono?: Tono; children: ReactNode; className?: string; punto?: boolean }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2 text-xs font-semibold", TONOS[tono], className)}>
      {punto && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

const PUNTOS: Record<"ok" | "aviso" | "error" | "neutro", string> = {
  ok: "bg-exito-punto",
  aviso: "bg-aviso-punto",
  error: "bg-rojo",
  neutro: "bg-[#9A9A9A]",
};

export function Punto({ tipo, className, vivo = false }: { tipo: keyof typeof PUNTOS; className?: string; vivo?: boolean }) {
  return (
    <span className={cn("relative inline-flex h-2.5 w-2.5 shrink-0", className)} aria-hidden="true">
      {vivo && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60", PUNTOS[tipo])} />}
      <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", PUNTOS[tipo])} />
    </span>
  );
}
