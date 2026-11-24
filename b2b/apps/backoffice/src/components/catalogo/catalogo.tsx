"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Encabezado } from "@/components/shell/encabezado";
import { Tarjeta, EstadoVacio } from "@/components/ui/datos";
import { FotoPieza } from "@/components/ui/foto-pieza";
import { VistaDividida } from "@/components/ui/dividida";
import { useDemo } from "@/datos/demo";
import { buscarPieza, catalogo, categoria, existencia, existencias, nombreCorto, urlFoto, vehiculo, type PiezaCatalogo } from "@/datos/catalogo";
import { LISTAS } from "@/datos/semilla";
import { cifra, diasEntre, porcentaje } from "@/lib/formato";
import { relacionadosActivos } from "@/lib/relacionados";
import { cn } from "@/lib/utils";
import { transicion } from "@/lib/movimiento";
import { motion } from "framer-motion";

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

const INDICE = catalogo.map((p) => ({ pieza: p, texto: normalizar(`${p.codigo} ${p.referencia} ${p.nombre} ${p.marca} ${p.ruta.join(" ")}`) }));

function ExistenciaTotal({ codigo }: { codigo: string }) {
  const total = existencias(codigo).reduce((s, e) => s + e.disponible, 0);
  const tipo = existencia(codigo);
  return <span className={cn("cifra text-base font-bold", tipo === "sin" && "text-rojo-oscuro", tipo === "pocas" && "text-aviso")}>{total}</span>;
}

function Detalle({ pieza, alElegir }: { pieza: PiezaCatalogo; alElegir: (codigo: string) => void }) {
  const { estado } = useDemo();
  const almacenes = existencias(pieza.codigo);
  const alternativas = catalogo.filter((p) => p.referencia && p.referencia === pieza.referencia && p.codigo !== pieza.codigo);
  const seCompraCon = relacionadosActivos(estado.reglas)
    ? (estado.relacionados.por_pieza[pieza.codigo] ?? []).slice(0, 5).flatMap((r) => {
        const p = buscarPieza(r.codigo);
        return p ? [{ ...r, pieza: p }] : [];
      })
    : [];

  return (
    <Tarjeta className="p-5 md:p-6">
      <div className="flex items-start gap-4">
        <FotoPieza src={urlFoto(pieza.foto)} alt={pieza.nombre} categoria={categoria(pieza)} className="h-28 w-28" />
        <div className="min-w-0">
          <h2 className="titular text-2xl leading-tight">
            {nombreCorto(pieza)} · {pieza.marca}
          </h2>
          <p className="mt-1 text-base text-texto-2">
            {pieza.codigo} · {vehiculo(pieza)}
          </p>
          <p className="mt-2 text-sm text-texto-3">{pieza.ruta.join(" › ")}</p>
        </div>
      </div>

      <h3 className="mt-6 text-lg font-bold">Referencias de fábrica</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <span className="rounded-[3px] bg-[#ECECEC] px-2.5 py-1.5 text-sm font-semibold">{pieza.referencia || "Sin referencia"}</span>
        {alternativas.map((a) => (
          <button
            key={a.codigo}
            type="button"
            onClick={() => alElegir(a.codigo)}
            className="rounded-[3px] border border-linea-fuerte bg-white px-2.5 py-1.5 text-sm font-semibold transition-colors hover:border-tinta"
          >
            {a.codigo} ({a.marca})
          </button>
        ))}
      </div>
      {alternativas.length > 0 && <p className="mt-1.5 text-xs text-texto-3">Las alternativas comparten la misma referencia de fábrica.</p>}

      <h3 className="mt-6 text-lg font-bold">Existencia por almacén</h3>
      <table className="mt-2 w-full overflow-hidden rounded-md border border-linea text-left">
        <thead>
          <tr>
            <th className="etiqueta-tabla h-10 bg-[#F2F2F2] px-4">Almacén</th>
            <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Disponible</th>
            <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Comprometido</th>
          </tr>
        </thead>
        <tbody>
          {almacenes.map((a) => (
            <tr key={a.almacen} className="border-t border-linea-suave">
              <td className="px-4 py-2.5">{a.almacen === "Duarte" ? "Duarte (despacho)" : a.almacen}</td>
              <td className={cn("cifra px-4 text-right font-bold", a.disponible === 0 && "text-rojo-oscuro")}>{a.disponible}</td>
              <td className="cifra px-4 text-right">{a.comprometido}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="mt-6 text-lg font-bold">Precio por lista</h3>
      <table className="mt-2 w-full overflow-hidden rounded-md border border-linea text-left">
        <tbody>
          {[...LISTAS, "Precio único (si se activa)"].map((l) => (
            <tr key={l} className="border-t border-linea-suave first:border-t-0">
              <td className="px-4 py-2.5">{l}</td>
              <td className="cifra px-4 text-right font-bold">{cifra(pieza.precio)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1.5 text-xs text-texto-3">En la demo todas las listas usan el precio del catálogo; en producción cada lista viene de SAP.</p>

      {seCompraCon.length > 0 && (
        <>
          <h3 className="mt-6 text-lg font-bold">Se pide junto con</h3>
          <ul className="mt-2 space-y-2">
            {seCompraCon.map(({ pieza: p, juntos, de, pct }) => (
              <li key={p.codigo}>
                <button type="button" onClick={() => alElegir(p.codigo)} className="flex w-full items-center gap-3 rounded-md border border-linea px-3 py-2 text-left transition-colors hover:border-tinta">
                  <FotoPieza src={urlFoto(p.foto)} alt="" categoria={categoria(p)} className="h-10 w-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{nombreCorto(p)}</span>
                    <span className="block text-xs text-texto-3">
                      {p.codigo} · {p.marca}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="cifra block text-sm font-bold">{porcentaje(pct)}</span>
                    <span className="block whitespace-nowrap text-xs text-texto-3">
                      en {juntos} de {de} pedidos
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-texto-3">
            Del historial de pedidos: piezas que salen en al menos el {estado.relacionados.umbral} % de los pedidos que traen esta, con 2 pedidos en común o más.
          </p>
        </>
      )}
    </Tarjeta>
  );
}

export function Catalogo() {
  const { estado } = useDemo();
  const [busqueda, setBusqueda] = useState("");
  const [elegido, setElegido] = useState<string | null>(null);

  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get("codigo");
    if (codigo) setElegido(codigo);
  }, []);

  const masPedidas = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const p of estado.pedidos.filter((x) => diasEntre(x.recibido, estado.ahora) <= 30)) {
      for (const l of p.lineas) cuenta.set(l.pieza.codigo, (cuenta.get(l.pieza.codigo) ?? 0) + l.cantidad);
    }
    return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([codigo]) => catalogo.find((p) => p.codigo === codigo)!).filter(Boolean);
  }, [estado.pedidos, estado.ahora]);

  const resultados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    if (!q) return masPedidas;
    const palabras = q.split(/\s+/);
    return INDICE.filter((x) => palabras.every((w) => x.texto.includes(w))).map((x) => x.pieza);
  }, [busqueda, masPedidas]);

  const visibles = resultados.slice(0, 60);
  const actual = elegido ? catalogo.find((p) => p.codigo === elegido) ?? null : null;

  useEffect(() => {
    if (elegido || !visibles[0] || new URLSearchParams(window.location.search).get("codigo")) return;
    if (window.matchMedia("(min-width: 1024px)").matches) setElegido(visibles[0].codigo);
  }, [elegido, visibles]);

  return (
    <>
      <Encabezado
        titulo="Catálogo"
        subtitulo={`Solo lectura · sincronizado desde SAP B1 hoy a las 7:00 a.m. · ${cifra(catalogo.length)} artículos`}
        acciones={<span className="rounded-md bg-[#ECECEC] px-4 py-2.5 text-sm font-bold">Solo lectura</span>}
      />
      <VistaDividida
        clave={actual?.codigo ?? null}
        tituloPanel={actual ? nombreCorto(actual) : "Pieza"}
        alCerrar={() => setElegido(null)}
        columnas="lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,1fr)]"
        lista={
          <>
            <label className="relative block">
              <span className="sr-only">Buscar por código, referencia, descripción o vehículo</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-texto-2" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Código, referencia de fábrica, descripción o vehículo"
                className="h-14 w-full rounded-md border-2 border-tinta bg-white pl-12 pr-12 text-lg font-semibold placeholder:font-normal placeholder:text-texto-3 focus:outline-none focus:ring-4 focus:ring-tinta/10"
              />
              {busqueda && (
                <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded text-texto-2 hover:text-tinta">
                  <X className="h-5 w-5" />
                </button>
              )}
            </label>
            <p className="mb-2 mt-4 text-sm text-texto-2">
              {busqueda.trim()
                ? `${resultados.length} resultado${resultados.length === 1 ? "" : "s"}${resultados.length > visibles.length ? ` · mostrando ${visibles.length}` : ""}`
                : "Las más pedidas por las tiendas del piloto en los últimos 30 días"}
            </p>
            {visibles.length === 0 ? (
              <div className="rounded-md border border-linea bg-white">
                <EstadoVacio icono="nav-buscar" titulo="Sin resultados" texto="Prueba con el código interno (LC201115), la referencia de fábrica (MD620563) o el vehículo (Lancer)." />
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border border-linea bg-white">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      <th className="etiqueta-tabla h-11 bg-[#F2F2F2] pl-5" colSpan={2}>
                        Artículo
                      </th>
                      <th className="etiqueta-tabla hidden bg-[#F2F2F2] px-3 sm:table-cell">Código</th>
                      <th className="etiqueta-tabla hidden bg-[#F2F2F2] px-3 md:table-cell">Marca</th>
                      <th className="etiqueta-tabla bg-[#F2F2F2] pr-5 text-right">Exist.</th>
                    </tr>
                  </thead>
                  <tbody key={busqueda}>
                    {visibles.map((p, i) => {
                      const activo = p.codigo === elegido;
                      return (
                        <tr
                          key={p.codigo}
                          onClick={() => setElegido(p.codigo)}
                          className={cn("aparecer relative cursor-pointer border-t border-linea-suave transition-colors", activo ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]")}
                          style={{ ["--i" as string]: Math.min(i, 10) }}
                        >
                          <td className="relative w-16 py-2.5 pl-5">
                            {activo && <motion.span layoutId="pieza-activa" className="absolute inset-y-0 left-0 w-[3px] bg-rojo" transition={transicion.resorte} />}
                            <FotoPieza src={urlFoto(p.foto)} alt="" categoria={categoria(p)} className="h-11 w-11" />
                          </td>
                          <td className="py-2.5 pl-3 pr-3">
                            <div className="font-semibold leading-snug">{nombreCorto(p)}</div>
                            <div className="text-sm text-texto-3">{vehiculo(p)}</div>
                          </td>
                          <td className="hidden whitespace-nowrap px-3 text-sm font-medium sm:table-cell">{p.codigo}</td>
                          <td className="hidden px-3 text-sm md:table-cell">{p.marca}</td>
                          <td className="pr-5 text-right">
                            <ExistenciaTotal codigo={p.codigo} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        }
        detalle={actual ? <Detalle pieza={actual} alElegir={setElegido} /> : <div className="rounded-md border border-dashed border-linea-fuerte bg-white px-6 py-16 text-center text-texto-2">Elige una pieza para ver su existencia y precios.</div>}
      />
    </>
  );
}
