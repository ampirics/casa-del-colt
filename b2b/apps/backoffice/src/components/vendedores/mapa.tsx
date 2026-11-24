"use client";

import { useState } from "react";
import Link from "next/link";
import { LienzoMapa } from "./lienzo-mapa";
import { Tarjeta } from "@/components/ui/datos";
import { Punto } from "@/components/ui/insignia";
import { useDemo, type ResumenVendedor } from "@/datos/demo";
import { hora } from "@/lib/formato";
import { NOMBRE_BASE, useApiKeyMapa, type BaseMapa } from "@/lib/mapa";
import { puedeVer } from "@/lib/permisos";
import { cn } from "@/lib/utils";

export function MapaVendedores({ filas, elegido, alElegir }: { filas: ResumenVendedor[]; elegido: string | null; alElegir: (codigo: string) => void }) {
  const { estado } = useDemo();
  const apiKey = useApiKeyMapa();
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const conPosicion = filas.filter((f) => f.vendedor.posicion);
  const sinPosicion = filas.filter((f) => !f.vendedor.posicion);

  const marcadores = conPosicion.map((f) => {
    const p = f.vendedor.posicion!;
    return { codigo: f.vendedor.codigo, nombre: f.vendedor.nombre, detalle: `${hora(p.hora)} · ${p.visita}`, lon: p.lon, lat: p.lat };
  });

  return (
    <div className="grid items-start gap-5 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-linea px-5 py-4">
          <h2 className="titular text-[22px] leading-tight">Dónde están</h2>
          <p className="text-sm text-texto-2">
            {conPosicion.length} vendedores en la calle · última posición de cada uno
          </p>
        </div>
        {apiKey === null ? (
          <div className="h-[420px] bg-[#F2F2F2] md:h-[500px]" />
        ) : (
          <LienzoMapa apiKey={apiKey} marcadores={marcadores} elegido={elegido} sobre={sobre} alElegir={alElegir} alSenalar={setSobre} alCargar={setBase} />
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-linea px-5 py-3 text-sm text-texto-2">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rotate-45 bg-rojo" aria-hidden="true" />
            Vendedor
          </span>
          {base === "contorno" && (
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 border-[1.5px] border-texto-3 bg-white" aria-hidden="true" />
              Ciudad de referencia
            </span>
          )}
          {base && (
            <span>
              Mapa: {NOMBRE_BASE[base]}
              {apiKey && base !== "maptiler" && <strong className="text-rojo-oscuro"> · MapTiler no respondió con la API key guardada</strong>}
            </span>
          )}
          {puedeVer(estado.cuenta.rol, "/configuracion") && (
            <Link href="/configuracion?pestana=mapa" className="relative font-semibold text-tinta underline after:absolute after:-inset-3 after:content-['']">
              Configurar API key
            </Link>
          )}
          <span className="w-full text-texto-3">Posiciones de ejemplo: en producción vienen del GPS del teléfono del vendedor.</span>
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
