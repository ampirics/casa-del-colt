"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Map as MapaGL, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cargarBase, LIMITES_RD, type BaseMapa } from "@/lib/mapa";
import { cn } from "@/lib/utils";

export interface MarcadorVendedor {
  codigo: string;
  nombre: string;
  detalle: string;
  lon: number;
  lat: number;
}

const TEXTOS = {
  "AttributionControl.ToggleAttribution": "Mostrar u ocultar los créditos del mapa",
  "Map.Title": "Mapa de República Dominicana con la posición de los vendedores",
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl y la rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ y la rueda para acercar el mapa",
};

const CIUDADES: { nombre: string; lon: number; lat: number; lado: "izq" | "der" | "abajo" }[] = [
  { nombre: "Santiago", lon: -70.69, lat: 19.45, lado: "izq" },
  { nombre: "La Vega", lon: -70.53, lat: 19.22, lado: "izq" },
  { nombre: "Santo Domingo", lon: -69.93, lat: 18.48, lado: "abajo" },
  { nombre: "San Pedro", lon: -69.31, lat: 18.46, lado: "abajo" },
  { nombre: "La Romana", lon: -68.97, lat: 18.43, lado: "der" },
];

const MARGEN = { top: 24, bottom: 32, left: 24, right: 24 };

interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Punto extends Caja {
  codigo: string;
}

interface Lugar {
  dx: number;
  dy: number;
  cabe: boolean;
}

function chocan(a: Caja, b: Caja) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Acomoda cada etiqueta alrededor de su marcador sin tapar a otra. La que no cabe se ve al señalarla. */
function colocar(puntos: Punto[], fijas: Caja[], ancho: number, alto: number) {
  const rombos = puntos.map((p) => ({ codigo: p.codigo, x: p.x - 9, y: p.y - 9, w: 18, h: 18 }));
  const ocupadas = [...fijas];
  const lugares: Record<string, Lugar> = {};
  for (const p of [...puntos].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const { w, h } = p;
    const opciones = [
      { dx: 13, dy: -h / 2 },
      { dx: -13 - w, dy: -h / 2 },
      { dx: 9, dy: -h - 9 },
      { dx: -9 - w, dy: 9 },
      { dx: 9, dy: 9 },
      { dx: -9 - w, dy: -h - 9 },
      { dx: -w / 2, dy: 12 },
      { dx: -w / 2, dy: -h - 12 },
      { dx: -w / 2, dy: 28 },
      { dx: -9 - w, dy: 30 },
    ];
    const caja = (o: { dx: number; dy: number }): Caja => ({ x: p.x + o.dx, y: p.y + o.dy, w, h });
    const dentro = (c: Caja) => c.x >= 4 && c.x + c.w <= ancho - 4 && c.y >= 4 && c.y + c.h <= alto - 4;
    const libre = opciones.find((o) => {
      const c = caja(o);
      return dentro(c) && !ocupadas.some((x) => chocan(c, x)) && !rombos.some((r) => r.codigo !== p.codigo && chocan(c, r));
    });
    const elegida = libre ?? opciones.find((o) => dentro(caja(o))) ?? opciones[0];
    lugares[p.codigo] = { ...elegida, cabe: Boolean(libre) };
    if (libre) ocupadas.push(caja(libre));
  }
  return lugares;
}

export function LienzoMapa({
  apiKey,
  marcadores,
  elegido,
  sobre,
  alElegir,
  alSenalar,
  alCargar,
}: {
  apiKey: string;
  marcadores: MarcadorVendedor[];
  elegido: string | null;
  sobre: string | null;
  alElegir: (codigo: string) => void;
  alSenalar: (codigo: string | null) => void;
  alCargar: (base: BaseMapa) => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const etiquetas = useRef(new Map<string, HTMLElement>());
  const [mapa, setMapa] = useState<MapaGL | null>(null);
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [fase, setFase] = useState<"cargando" | "listo" | "error">("cargando");
  const [nodos, setNodos] = useState<Record<string, HTMLElement>>({});
  const [lugares, setLugares] = useState<Record<string, Lugar>>({});

  useEffect(() => {
    const corte = new AbortController();
    let creado: MapaGL | null = null;
    setFase("cargando");
    (async () => {
      const [{ Map: Mapa, NavigationControl, setWorkerUrl }, { base: elegida, estilo }] = await Promise.all([import("maplibre-gl"), cargarBase(apiKey, corte.signal)]);
      if (corte.signal.aborted || !caja.current) return;
      setWorkerUrl("/mapa/maplibre-gl-worker.mjs");
      creado = new Mapa({
        container: caja.current,
        style: estilo,
        bounds: LIMITES_RD,
        fitBoundsOptions: { padding: MARGEN },
        maxBounds: [
          [-75.5, 15.5],
          [-65, 22],
        ],
        maxZoom: 17,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
        locale: TEXTOS,
      });
      creado.touchZoomRotate.disableRotation();
      creado.keyboard.disableRotation();
      creado.addControl(new NavigationControl({ showCompass: false }), "top-right");
      creado.on("error", (e) => console.warn("Mapa:", e.error?.message));
      creado.once("load", () => setFase("listo"));
      setMapa(creado);
      setBase(elegida);
      alCargar(elegida);
    })().catch(() => {
      if (!corte.signal.aborted) setFase("error");
    });
    return () => {
      corte.abort();
      creado?.remove();
      setMapa(null);
    };
    // alCargar es un setState: no cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const posiciones = JSON.stringify(marcadores.map((m) => [m.codigo, m.lon, m.lat]));

  useEffect(() => {
    if (!mapa) return;
    let vivo = true;
    const puestos: Marker[] = [];
    import("maplibre-gl").then(({ Marker: Marcador }) => {
      if (!vivo) return;
      const nuevos: Record<string, HTMLElement> = {};
      const poner = (clave: string, lon: number, lat: number) => {
        const elemento = document.createElement("div");
        elemento.className = "h-0 w-0";
        puestos.push(new Marcador({ element: elemento, anchor: "top-left" }).setLngLat([lon, lat]).addTo(mapa));
        nuevos[clave] = elemento;
      };
      if (base === "contorno") for (const c of CIUDADES) poner(`ciudad-${c.nombre}`, c.lon, c.lat);
      for (const [codigo, lon, lat] of JSON.parse(posiciones) as [string, number, number][]) poner(codigo, lon, lat);
      setNodos(nuevos);
    });
    return () => {
      vivo = false;
      for (const m of puestos) m.remove();
      setNodos({});
    };
  }, [mapa, base, posiciones]);

  const acomodar = useCallback(() => {
    if (!mapa) return;
    const { clientWidth: ancho, clientHeight: alto } = mapa.getContainer();
    const fijas: Caja[] = [
      { x: ancho - 48, y: 0, w: 48, h: 84 },
      { x: ancho - 300, y: alto - 28, w: 300, h: 28 },
    ];
    if (base === "contorno") {
      for (const c of CIUDADES) {
        const { x, y } = mapa.project([c.lon, c.lat]);
        const w = c.nombre.length * 8 + 6;
        if (c.lado === "abajo") fijas.push({ x: x - w / 2, y: y - 5, w, h: 32 });
        else fijas.push({ x: c.lado === "izq" ? x - 12 - w : x - 5, y: y - 9, w: w + 17, h: 18 });
      }
    }
    const puntos: Punto[] = [];
    for (const [codigo, lon, lat] of JSON.parse(posiciones) as [string, number, number][]) {
      const etiqueta = etiquetas.current.get(codigo);
      const { x, y } = mapa.project([lon, lat]);
      if (etiqueta) puntos.push({ codigo, x, y, w: etiqueta.offsetWidth, h: etiqueta.offsetHeight });
    }
    setLugares(colocar(puntos, fijas, ancho, alto));
  }, [mapa, base, posiciones]);

  useEffect(() => {
    if (!mapa) return;
    let vivo = true;
    let cuadro = requestAnimationFrame(acomodar);
    document.fonts.ready.then(() => vivo && acomodar());
    const alCambiarTamano = () => {
      mapa.fitBounds(LIMITES_RD, { padding: MARGEN, animate: false });
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(acomodar);
    };
    mapa.on("moveend", acomodar);
    mapa.on("resize", alCambiarTamano);
    return () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      mapa.off("moveend", acomodar);
      mapa.off("resize", alCambiarTamano);
    };
  }, [mapa, acomodar, nodos]);

  useEffect(() => {
    for (const [clave, nodo] of Object.entries(nodos)) {
      nodo.style.zIndex = clave.startsWith("ciudad-") ? "0" : clave === sobre ? "3" : clave === elegido ? "2" : "1";
    }
  }, [nodos, sobre, elegido]);

  return (
    <div className="relative isolate h-[420px] bg-[#F2F2F2] md:h-[500px]">
      <div ref={caja} className="h-full w-full" />

      {fase === "cargando" && (
        <p role="status" className="pointer-events-none absolute left-4 top-4 text-sm font-semibold text-texto-2">
          Cargando el mapa
        </p>
      )}
      {fase === "error" && (
        <p role="alert" className="absolute inset-0 flex items-center justify-center bg-[#F2F2F2] px-6 text-center text-texto-2">
          Este navegador no pudo mostrar el mapa. La última posición de cada vendedor está en la lista.
        </p>
      )}

      {CIUDADES.map((c) => {
        const nodo = nodos[`ciudad-${c.nombre}`];
        return (
          nodo &&
          createPortal(
            <span className="pointer-events-none block font-sans">
              <span className="absolute -left-1 -top-1 h-2 w-2 border-[1.5px] border-texto-3 bg-white" />
              <span
                className={cn(
                  "absolute whitespace-nowrap text-2xs font-semibold uppercase tracking-[0.04em] text-texto-3",
                  c.lado === "izq" && "-top-2 right-3",
                  c.lado === "der" && "-top-2 left-3",
                  c.lado === "abajo" && "left-0 top-2 -translate-x-1/2",
                )}
              >
                {c.nombre}
              </span>
            </span>,
            nodo,
            c.nombre,
          )
        );
      })}

      {marcadores.map((m) => {
        const nodo = nodos[m.codigo];
        const lugar = lugares[m.codigo];
        const activo = m.codigo === elegido || m.codigo === sobre;
        const visible = Boolean(lugar && (lugar.cabe || activo));
        return (
          nodo &&
          createPortal(
            <button
              type="button"
              aria-label={`${m.nombre}: ${m.detalle}`}
              onClick={() => alElegir(m.codigo)}
              onMouseEnter={() => alSenalar(m.codigo)}
              onMouseLeave={() => alSenalar(null)}
              onFocus={() => alSenalar(m.codigo)}
              onBlur={() => alSenalar(null)}
              className="absolute -left-3.5 -top-3.5 flex h-7 w-7 cursor-pointer items-center justify-center font-sans focus:outline-none"
            >
              <span className="h-3 w-3 rotate-45 border-2 border-white bg-rojo [box-sizing:content-box]" />
              <span
                ref={(el) => {
                  if (el) etiquetas.current.set(m.codigo, el);
                  else etiquetas.current.delete(m.codigo);
                }}
                className={cn(
                  "absolute block whitespace-nowrap border bg-white py-1 pl-3 pr-2.5 text-left before:absolute before:-inset-y-px before:-left-px before:w-[3px] before:bg-rojo before:content-['']",
                  activo ? "border-tinta shadow-[inset_0_0_0_1px_#111]" : "border-linea-fuerte",
                  !visible && "pointer-events-none invisible",
                )}
                style={{ left: 14 + (lugar?.dx ?? 13), top: 14 + (lugar?.dy ?? -22) }}
              >
                <span className="block text-sm font-bold leading-[18px] text-tinta">{m.nombre}</span>
                <span className="block text-xs font-medium leading-4 text-texto-2">{m.detalle}</span>
              </span>
            </button>,
            nodo,
            m.codigo,
          )
        );
      })}
    </div>
  );
}
