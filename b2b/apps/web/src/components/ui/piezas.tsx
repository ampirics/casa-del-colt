"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import type { EstadoPedido, Existencia } from "@/lib/contrato";
import { cn } from "@/lib/utils";
import { Boton } from "./boton";
import { LineasVelocidad } from "@/components/marca/lineas";

/** Título de sección con las líneas de velocidad. */
export function Titulo({ children, nivel = 1, className }: { children: ReactNode; nivel?: 1 | 2; className?: string }) {
  const Etiqueta = nivel === 1 ? "h1" : "h2";
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <LineasVelocidad className={nivel === 1 ? "h-[18px] w-10" : "h-4 w-8"} />
      <Etiqueta className={cn("titular min-w-0 break-words leading-tight", nivel === 1 ? "text-3xl lg:text-4xl" : "text-2xl")}>{children}</Etiqueta>
    </div>
  );
}

export function Foto({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [rota, setRota] = useState(false);
  useEffect(() => {
    setRota(false);
  }, [src]);
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden border border-linea-suave bg-white", className)}>
      {src && !rota ? (
        // Las fotos vienen del servidor de fotos (4180); no pasan por el optimizador de Next.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" onError={() => setRota(true)} className="h-full w-full object-contain" />
      ) : (
        <span className="px-1 text-center text-2xs text-texto-3">Sin foto</span>
      )}
    </div>
  );
}

const EXISTENCIA: Record<Existencia, { texto: string; punto: string; color: string }> = {
  disponible: { texto: "Disponible", punto: "bg-exito-punto", color: "text-exito" },
  pocas: { texto: "Pocas unidades", punto: "bg-rojo", color: "text-rojo-oscuro" },
  sin: { texto: "Sin existencia · por confirmar", punto: "bg-aviso-punto", color: "text-aviso" },
};

export function EtiquetaExistencia({ existencia, className }: { existencia: Existencia; className?: string }) {
  const e = EXISTENCIA[existencia];
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-medium", e.color, className)}>
      <span className={cn("h-2 w-2 shrink-0 rounded-full", e.punto)} aria-hidden="true" />
      {e.texto}
    </span>
  );
}

export const ESTADOS: Record<EstadoPedido, { texto: string; clase: string }> = {
  recibido: { texto: "Recibido", clase: "bg-linea-suave text-tinta" },
  en_espera_de_credito: { texto: "En espera de crédito", clase: "bg-rojo-suave text-rojo-oscuro" },
  aprobado: { texto: "Aprobado", clase: "bg-info-suave text-info" },
  en_preparacion: { texto: "En preparación", clase: "bg-tinta text-white" },
  despachado: { texto: "Despachado", clase: "bg-info-suave text-info" },
  entregado: { texto: "Entregado", clase: "bg-exito-suave text-exito" },
  rechazado: { texto: "Rechazado", clase: "bg-rojo-suave text-rojo-oscuro" },
};

export function Insignia({ children, clase }: { children: ReactNode; clase: string }) {
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs font-semibold", clase)}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

export function EstadoDePedido({ estado }: { estado: EstadoPedido }) {
  const e = ESTADOS[estado];
  return <Insignia clase={e.clase}>{e.texto}</Insignia>;
}

/** Cantidad con menos y más. Áreas de 44 px; el número se puede escribir. */
export function Cantidad({
  valor,
  onCambio,
  min = 1,
  compacto = false,
  etiqueta = "Cantidad",
  deshabilitado,
}: {
  valor: number;
  onCambio: (n: number) => void;
  min?: number;
  compacto?: boolean;
  etiqueta?: string;
  deshabilitado?: boolean;
}) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => {
    setTexto(String(valor));
  }, [valor]);
  const alto = compacto ? "h-9" : "h-11";
  const confirmar = () => {
    const n = Math.max(min, Math.min(9999, Math.round(Number(texto) || min)));
    setTexto(String(n));
    if (n !== valor) onCambio(n);
  };
  return (
    <div className={cn("inline-flex shrink-0 items-stretch rounded-md border border-linea-fuerte bg-white", alto)}>
      <button
        type="button"
        aria-label="Quitar uno"
        disabled={deshabilitado || valor <= min}
        onClick={() => onCambio(valor - 1)}
        className="flex w-11 items-center justify-center text-tinta hover:bg-black/[0.04] disabled:opacity-35"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        aria-label={etiqueta}
        inputMode="numeric"
        value={texto}
        disabled={deshabilitado}
        onChange={(e) => setTexto(e.target.value.replace(/\D/g, ""))}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === "Enter" && confirmar()}
        className="cifra w-12 border-x border-linea text-center text-base font-bold outline-none focus-visible:outline-none focus:bg-rojo-suave/40"
      />
      <button
        type="button"
        aria-label="Agregar uno"
        disabled={deshabilitado}
        onClick={() => onCambio(valor + 1)}
        className="flex w-11 items-center justify-center text-rojo hover:bg-black/[0.04] disabled:opacity-35"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Esqueleto({ className }: { className?: string }) {
  return <div className={cn("esqueleto rounded", className)} aria-hidden="true" />;
}

export function Cargando({ filas = 4, className }: { filas?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <Esqueleto key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

export function Vacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 border border-dashed border-linea-fuerte bg-white p-6 sm:p-8">
      <LineasVelocidad animar={false} />
      <p className="titular text-xl">{titulo}</p>
      {texto && <p className="max-w-prose text-texto-2">{texto}</p>}
      {accion}
    </div>
  );
}

export function ErrorCarga({ texto, onReintentar }: { texto: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 border-l-4 border-rojo bg-rojo-suave p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-bold text-rojo-oscuro">No pudimos cargar esto</p>
        <p className="text-sm text-texto-2">{texto}</p>
      </div>
      {onReintentar && (
        <Boton variante="primario" onClick={onReintentar}>
          Reintentar
        </Boton>
      )}
    </div>
  );
}

export function AvisoBloque({
  tono = "rojo",
  titulo,
  children,
  accion,
  icono,
}: {
  tono?: "rojo" | "aviso" | "exito";
  titulo: string;
  children?: ReactNode;
  accion?: ReactNode;
  icono?: ReactNode;
}) {
  const estilos = {
    rojo: "border-rojo bg-rojo-suave [&_.t]:text-rojo-oscuro",
    aviso: "border-aviso-punto bg-aviso-suave [&_.t]:text-aviso",
    exito: "border-exito-punto bg-exito-suave [&_.t]:text-exito",
  }[tono];
  return (
    <div className={cn("flex flex-col gap-3 border-l-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5", estilos)}>
      <div className="flex min-w-0 gap-3">
        {icono}
        <div className="min-w-0">
          <p className="t break-words font-bold">{titulo}</p>
          {children && <div className="mt-0.5 text-sm text-texto-2">{children}</div>}
        </div>
      </div>
      {accion && <div className="shrink-0">{accion}</div>}
    </div>
  );
}

export function Chip({ children, onQuitar }: { children: ReactNode; onQuitar?: () => void }) {
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded bg-tinta pl-3 pr-1 text-sm font-semibold text-white">
      <span className="truncate">{children}</span>
      {onQuitar && (
        <button type="button" onClick={onQuitar} aria-label="Quitar filtro" className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/10">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}

export function Dato({ etiqueta, valor, className }: { etiqueta: string; valor: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 border border-linea bg-white p-4", className)}>
      <p className="text-sm text-texto-3">{etiqueta}</p>
      <p className="cifra mt-1 break-words text-xl font-bold">{valor}</p>
    </div>
  );
}
