"use client";

import { useState } from "react";
import { Tarjeta } from "@/components/ui/datos";
import { Punto } from "@/components/ui/insignia";
import type { ResumenVendedor } from "@/datos/demo";
import { hora } from "@/lib/formato";
import { cn } from "@/lib/utils";

const ANCHO = 940;
const ALTO = 550;
const ESCALA = 220;
const COSENO = 0.947;
const LON_0 = -72.2;
const LAT_0 = 20.05;

function px(lon: number, lat: number): [number, number] {
  return [(lon - LON_0) * ESCALA * COSENO, (LAT_0 - lat) * ESCALA];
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

const TRAZO = `${CONTORNO.map(([lon, lat], i) => `${i ? "L" : "M"}${px(lon, lat).map((n) => n.toFixed(1)).join(" ")}`).join(" ")} Z`;

const CIUDADES: { nombre: string; lon: number; lat: number; lado: "izq" | "abajo" }[] = [
  { nombre: "Santiago", lon: -70.69, lat: 19.45, lado: "izq" },
  { nombre: "La Vega", lon: -70.53, lat: 19.22, lado: "izq" },
  { nombre: "Santo Domingo", lon: -69.93, lat: 18.48, lado: "abajo" },
  { nombre: "San Pedro", lon: -69.31, lat: 18.46, lado: "abajo" },
  { nombre: "La Romana", lon: -68.97, lat: 18.43, lado: "abajo" },
];

interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

function chocan(a: Caja, b: Caja) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const PUNTOS = CIUDADES.map((c) => {
  const [x, y] = px(c.lon, c.lat);
  const w = c.nombre.length * 7.6 + 6;
  const caja: Caja = c.lado === "izq" ? { x: x - 9 - w, y: y - 9, w: w + 14, h: 18 } : { x: x - w / 2, y: y + 20, w, h: 15 };
  return { ...c, x, y, caja };
});

const ALTO_ETIQUETA = 40;

function colocar(marcadores: { codigo: string; x: number; y: number; w: number }[], fijas: Caja[]) {
  const ocupadas = [...fijas, ...marcadores.map((m) => ({ x: m.x - 8, y: m.y - 8, w: 16, h: 16 }))];
  const cajas: Record<string, Caja> = {};
  for (const m of [...marcadores].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const h = ALTO_ETIQUETA;
    const opciones: Caja[] = [
      { x: m.x + 13, y: m.y - h / 2, w: m.w, h },
      { x: m.x - 13 - m.w, y: m.y - h / 2, w: m.w, h },
      { x: m.x + 9, y: m.y - h - 9, w: m.w, h },
      { x: m.x - 9 - m.w, y: m.y + 9, w: m.w, h },
      { x: m.x + 9, y: m.y + 9, w: m.w, h },
      { x: m.x - 9 - m.w, y: m.y - h - 9, w: m.w, h },
    ];
    const propio = (c: Caja) => c.x === m.x - 8 && c.y === m.y - 8 && c.w === 16;
    const libre = opciones.find(
      (o) => o.x >= 4 && o.x + o.w <= ANCHO - 4 && o.y >= 4 && o.y + o.h <= ALTO - 4 && !ocupadas.some((c) => !propio(c) && chocan(o, c)),
    );
    const elegida = libre ?? opciones.find((o) => o.x >= 4 && o.x + o.w <= ANCHO - 4) ?? opciones[0];
    cajas[m.codigo] = elegida;
    ocupadas.push(elegida);
  }
  return cajas;
}

export function MapaVendedores({ filas, elegido, alElegir }: { filas: ResumenVendedor[]; elegido: string | null; alElegir: (codigo: string) => void }) {
  const [sobre, setSobre] = useState<string | null>(null);
  const conPosicion = filas.filter((f) => f.vendedor.posicion);
  const sinPosicion = filas.filter((f) => !f.vendedor.posicion);

  const marcadores = conPosicion.map((f) => {
    const p = f.vendedor.posicion!;
    const [x, y] = px(p.lon, p.lat);
    const detalle = `${hora(p.hora)} · ${p.visita}`;
    return { codigo: f.vendedor.codigo, nombre: f.vendedor.nombre, detalle, x, y, w: Math.max(f.vendedor.nombre.length * 7.4, detalle.length * 5.8) + 22 };
  });
  const cajas = colocar(marcadores, PUNTOS.map((c) => c.caja));
  const orden = [...marcadores].sort((a, b) => Number(a.codigo === elegido || a.codigo === sobre) - Number(b.codigo === elegido || b.codigo === sobre));

  return (
    <div className="grid items-start gap-5 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-linea px-5 py-4">
          <h2 className="titular text-[22px] leading-tight">Dónde están</h2>
          <p className="text-sm text-texto-2">
            {conPosicion.length} vendedores en la calle · última posición de cada uno
          </p>
        </div>
        <div className="overflow-x-auto bg-[#F2F2F2]">
          <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="block w-full min-w-[620px]" role="group" aria-label="Mapa esquemático de República Dominicana con la posición de los vendedores">
            <path d={TRAZO} fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" strokeLinejoin="miter" />
            {PUNTOS.map((c) => (
              <g key={c.nombre}>
                <rect x={c.x - 3.5} y={c.y - 3.5} width="7" height="7" fill="#FFFFFF" stroke="#6B6B6B" strokeWidth="1.5" />
                <text
                  x={c.lado === "izq" ? c.x - 9 : c.x}
                  y={c.lado === "izq" ? c.y + 4 : c.y + 32}
                  textAnchor={c.lado === "izq" ? "end" : "middle"}
                  className="fill-texto-3 text-[13px] font-semibold uppercase tracking-[0.04em]"
                >
                  {c.nombre}
                </text>
              </g>
            ))}
            {orden.map((m) => {
              const caja = cajas[m.codigo];
              const activo = m.codigo === elegido || m.codigo === sobre;
              return (
                <g
                  key={m.codigo}
                  role="button"
                  tabIndex={0}
                  aria-label={`${m.nombre}: ${m.detalle}`}
                  className="cursor-pointer focus:outline-none"
                  onClick={() => alElegir(m.codigo)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    alElegir(m.codigo);
                  }}
                  onMouseEnter={() => setSobre(m.codigo)}
                  onMouseLeave={() => setSobre(null)}
                  onFocus={() => setSobre(m.codigo)}
                  onBlur={() => setSobre(null)}
                >
                  <rect x={caja.x} y={caja.y} width={caja.w} height={caja.h} fill="#FFFFFF" stroke={activo ? "#111111" : "#CFCFCF"} strokeWidth={activo ? 2 : 1} />
                  <rect x={caja.x} y={caja.y} width="3" height={caja.h} fill="#ED1821" />
                  <text x={caja.x + 11} y={caja.y + 17} className="fill-tinta text-[14px] font-bold">
                    {m.nombre}
                  </text>
                  <text x={caja.x + 11} y={caja.y + 32} className="fill-texto-2 text-[12.5px] font-medium">
                    {m.detalle}
                  </text>
                </g>
              );
            })}
            {marcadores.map((m) => (
              <rect key={m.codigo} x={m.x - 6} y={m.y - 6} width="12" height="12" fill="#ED1821" stroke="#FFFFFF" strokeWidth="2" transform={`rotate(45 ${m.x} ${m.y})`} className="pointer-events-none" />
            ))}
          </svg>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-linea px-5 py-3 text-sm text-texto-2">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rotate-45 bg-rojo" aria-hidden="true" />
            Vendedor
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 border-[1.5px] border-texto-3 bg-white" aria-hidden="true" />
            Ciudad de referencia
          </span>
          <span className="ml-auto text-texto-3">Posiciones de ejemplo: en producción vienen del GPS del teléfono del vendedor.</span>
        </div>
      </Tarjeta>

      <Tarjeta>
        <h2 className="titular border-b border-linea px-5 py-4 text-[22px] leading-tight">Última posición</h2>
        <ul className="divide-y divide-linea-suave">
          {[...conPosicion, ...sinPosicion].map((f) => {
            const p = f.vendedor.posicion;
            const activo = f.vendedor.codigo === elegido || f.vendedor.codigo === sobre;
            return (
              <li key={f.vendedor.codigo}>
                <button
                  type="button"
                  onClick={() => alElegir(f.vendedor.codigo)}
                  onMouseEnter={() => setSobre(f.vendedor.codigo)}
                  onMouseLeave={() => setSobre(null)}
                  className={cn("flex w-full items-start gap-3 px-5 py-3 text-left transition-colors", activo ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]")}
                >
                  <Punto tipo={p ? "ok" : "neutro"} className="mt-1.5" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-tight">{f.vendedor.nombre}</span>
                    <span className="block text-sm text-texto-2">{p ? p.visita : "En mostrador, sin posición"}</span>
                    <span className="block text-sm text-texto-3">{f.vendedor.ruta}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="cifra block text-sm font-bold">{p ? hora(p.hora) : "—"}</span>
                    {f.vendedor.visitas_previstas > 0 && (
                      <span className="cifra block text-sm text-texto-3">
                        {f.vendedor.visitas_hechas} de {f.vendedor.visitas_previstas} visitas
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Tarjeta>
    </div>
  );
}
