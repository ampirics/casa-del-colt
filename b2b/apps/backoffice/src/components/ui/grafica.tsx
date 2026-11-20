"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TonoBarra = "rojo" | "negro" | "gris";

const COLOR: Record<TonoBarra, string> = {
  rojo: "bg-rojo",
  negro: "bg-tinta",
  gris: "bg-[#8A8A8A]",
};

export interface Barra {
  clave: string;
  eje: string;
  valor: number;
  tono: TonoBarra;
  nombre: string;
  vacia?: boolean;
}

export function Leyenda({ elementos, className }: { elementos: { tono: TonoBarra; texto: string }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-texto-2", className)}>
      {elementos.map((e) => (
        <li key={e.texto} className="flex items-center gap-2">
          <span className={cn("h-3 w-3 rounded-[2px]", COLOR[e.tono])} aria-hidden="true" />
          {e.texto}
        </li>
      ))}
    </ul>
  );
}

export function GraficaBarras({
  barras,
  formato,
  formatoCorto,
  alto = 220,
  etiquetas = 3,
  titulo,
  cada = 1,
}: {
  barras: Barra[];
  formato: (n: number) => string;
  formatoCorto: (n: number) => string;
  alto?: number;
  etiquetas?: number;
  titulo: string;
  cada?: number;
}) {
  const [activa, setActiva] = useState<string | null>(null);
  const maximo = Math.max(1, ...barras.map((b) => b.valor));
  const destacadas = new Set(
    [...barras]
      .filter((b) => b.valor > 0)
      .sort((a, b) => b.valor - a.valor)
      .slice(0, etiquetas)
      .map((b) => b.clave),
  );
  const pico = [...barras].sort((a, b) => b.valor - a.valor)[0]?.clave;
  const lineas = [0.25, 0.5, 0.75, 1];

  return (
    <figure className="relative">
      <div className="relative" style={{ height: alto + 48 }}>
        <div className="absolute inset-x-0 top-6" style={{ height: alto }} aria-hidden="true">
          {lineas.map((l) => (
            <span key={l} className="absolute inset-x-0 h-px bg-[#EFEFEF]" style={{ bottom: `${l * 100}%` }} />
          ))}
          <span className="absolute inset-x-0 bottom-0 h-px bg-[#D9D9D9]" />
        </div>
        <div className="absolute inset-x-0 top-6 flex items-end gap-[2px]" style={{ height: alto }}>
          {barras.map((b, i) => {
            const altura = b.vacia ? 0 : Math.max(b.valor > 0 ? 3 : 0, (b.valor / maximo) * alto);
            const enfocada = activa === b.clave;
            return (
              <div key={b.clave} className="relative flex h-full flex-1 items-end justify-center">
                {destacadas.has(b.clave) && !enfocada && (
                  <span className={cn("cifra absolute text-xs font-bold text-tinta", b.clave !== pico && "max-md:hidden")} style={{ bottom: altura + 6 }}>
                    {formatoCorto(b.valor)}
                  </span>
                )}
                {b.vacia ? (
                  <span className="h-[3px] w-full max-w-6 rounded-[1px] bg-[#E6E6E6]" aria-hidden="true" />
                ) : (
                  <button
                    type="button"
                    aria-label={`${b.eje}: ${formato(b.valor)} · ${b.nombre}`}
                    onPointerEnter={() => setActiva(b.clave)}
                    onPointerLeave={() => setActiva(null)}
                    onFocus={() => setActiva(b.clave)}
                    onBlur={() => setActiva(null)}
                    className="group/barra absolute inset-x-0 bottom-0 top-0 flex items-end justify-center focus:outline-none"
                  >
                    <span
                      className={cn(
                        "crecer block w-[72%] max-w-6 transition-[filter,opacity] duration-150",
                        COLOR[b.tono],
                        activa && !enfocada && "opacity-55",
                        "group-focus-visible/barra:outline group-focus-visible/barra:outline-2 group-focus-visible/barra:outline-offset-2 group-focus-visible/barra:outline-rojo",
                      )}
                      style={{ height: altura, animationDelay: `${Math.min(i, 23) * 18}ms` }}
                    />
                  </button>
                )}
                {enfocada && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute z-10 w-max -translate-x-1/2 rounded-[3px] bg-tinta px-2.5 py-1.5 text-xs text-white shadow-menu"
                    style={{ bottom: altura + 8, left: "50%" }}
                  >
                    <span className="block font-semibold">{b.eje}</span>
                    <span className="cifra block text-sm font-bold">{formato(b.valor)}</span>
                    <span className="block text-white/70">{b.nombre}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex gap-[2px]" aria-hidden="true">
          {barras.map((b, i) => (
            <span key={b.clave} className={cn("flex-1 text-center text-2xs text-texto-3", barras.length > 12 && i % 3 !== 0 && "max-md:invisible")}>
              {i % cada === 0 ? b.eje : ""}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{titulo}</caption>
        <tbody>
          {barras
            .filter((b) => !b.vacia)
            .map((b) => (
              <tr key={b.clave}>
                <th scope="row">{b.eje}</th>
                <td>{formato(b.valor)}</td>
                <td>{b.nombre}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}

export function BarraApilada({ partes, etiqueta }: { partes: { clave: string; valor: number; tono: TonoBarra; nombre: string }[]; etiqueta: string }) {
  const total = partes.reduce((s, p) => s + p.valor, 0) || 1;
  return (
    <div className="flex h-4 w-full gap-[2px]" role="img" aria-label={`${etiqueta}: ${partes.map((p) => `${p.nombre} ${p.valor}`).join(", ")}`}>
      {partes
        .filter((p) => p.valor > 0)
        .map((p, i) => (
          <span
            key={p.clave}
            className={cn("trazo h-full", COLOR[p.tono], i === 0 && "rounded-l-[2px]", i === partes.length - 1 && "rounded-r-[2px]")}
            style={{ width: `${(p.valor / total) * 100}%`, animationDelay: `${i * 120}ms` }}
          />
        ))}
    </div>
  );
}

export function TarjetaGrafica({ titulo, accion, children, className }: { titulo: string; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-md border border-linea bg-white p-5", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="titular text-xl">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}
