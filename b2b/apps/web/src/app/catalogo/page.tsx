"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { AgregarPieza } from "@/components/pedido/comunes";
import { ResumenCarrito } from "@/components/pedido/resumen-carrito";
import { Boton } from "@/components/ui/boton";
import { Selector } from "@/components/ui/campos";
import { Chip, ErrorCarga, Esqueleto, EtiquetaExistencia, Foto, Titulo, Vacio } from "@/components/ui/piezas";
import type { Existencia, FiltrosBusqueda } from "@/lib/contrato";
import { rd } from "@/lib/formato";
import { fuente, useDatos } from "@/lib/portal";
import { cn } from "@/lib/utils";

const POR_PAGINA = 20;
const NIVELES = ["marca", "modelo", "anio", "motor"] as const;
const ETIQUETA_NIVEL = { marca: "Marca", modelo: "Modelo", anio: "Año", motor: "Motor" };
const EXISTENCIAS: { valor: Existencia | ""; texto: string }[] = [
  { valor: "", texto: "Todas" },
  { valor: "disponible", texto: "Disponible" },
  { valor: "pocas", texto: "Pocas unidades" },
  { valor: "sin", texto: "Sin existencia (por confirmar)" },
];

function useFiltros() {
  const params = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const filtros: FiltrosBusqueda = {
    q: params.get("q") ?? undefined,
    vehiculo: params.get("vehiculo") && params.get("vehiculo") !== "elegir" ? params.get("vehiculo")! : undefined,
    categoria: params.get("categoria") ?? undefined,
    marca: params.get("marca") ?? undefined,
    existencia: (params.get("existencia") as Existencia) || undefined,
    pagina: Number(params.get("pagina")) || 1,
  };
  const cambiar = (cambios: Partial<Record<keyof FiltrosBusqueda, string | number | undefined>>) => {
    const s = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(cambios)) {
      if (v === undefined || v === "") s.delete(k);
      else s.set(k, String(v));
    }
    if (!("pagina" in cambios)) s.delete("pagina");
    router.push(`${ruta}${s.toString() ? `?${s}` : ""}`, { scroll: false });
  };
  return { filtros, cambiar, elegirVehiculo: params.get("vehiculo") === "elegir" };
}

function SelectorVehiculo({ valor, onCambio, resaltar }: { valor?: string; onCambio: (v?: string) => void; resaltar: boolean }) {
  const partes = useMemo(() => (valor ? `${valor}|||`.split("|").slice(0, 4) : ["", "", "", ""]), [valor]);
  const [opciones, setOpciones] = useState<Record<string, string[]>>({});
  const [error, setError] = useState(false);

  useEffect(() => {
    let vivo = true;
    const [marca, modelo, anio] = partes;
    const cargar = (nivel: string, p: Promise<{ opciones: string[] }>) =>
      p.then(
        (r) => {
          if (vivo) setOpciones((o) => ({ ...o, [nivel]: r.opciones }));
        },
        () => {
          if (vivo) setError(true);
        },
      );
    cargar("marca", fuente.vehiculos());
    if (marca) cargar("modelo", fuente.vehiculos(marca));
    if (marca && modelo) cargar("anio", fuente.vehiculos(marca, modelo));
    if (marca && modelo && anio) cargar("motor", fuente.vehiculos(marca, modelo, anio));
    return () => {
      vivo = false;
    };
  }, [partes]);

  const elegir = (i: number, v: string) => {
    const nuevas = [...partes.slice(0, i), v, "", "", ""].slice(0, 4);
    const texto = nuevas.join("|").replace(/\|+$/, "");
    onCambio(texto || undefined);
  };

  return (
    <fieldset className={cn("space-y-2", resaltar && "outline outline-2 outline-offset-4 outline-rojo")}>
      <legend className="etiqueta-tabla mb-2">Tu vehículo</legend>
      {error && <p className="text-sm text-rojo-oscuro">No se pudieron cargar los vehículos.</p>}
      {NIVELES.map((nivel, i) => {
        const habilitado = i === 0 || !!partes[i - 1];
        return (
          <div key={nivel}>
            <label htmlFor={`veh-${nivel}`} className="sr-only">
              {ETIQUETA_NIVEL[nivel]}
            </label>
            <Selector id={`veh-${nivel}`} value={partes[i]} disabled={!habilitado} onChange={(e) => elegir(i, e.target.value)} className="h-11 text-sm">
              <option value="">{ETIQUETA_NIVEL[nivel]}</option>
              {(habilitado ? (opciones[nivel] ?? []) : []).map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </Selector>
          </div>
        );
      })}
      {valor && (
        <button type="button" onClick={() => onCambio(undefined)} className="h-11 font-bold text-rojo-fuerte hover:underline">
          Quitar vehículo
        </button>
      )}
    </fieldset>
  );
}

function Filtros({ marcas }: { marcas: string[] }) {
  const { filtros, cambiar, elegirVehiculo } = useFiltros();
  const categorias = useDatos(() => fuente.categorias(), []);
  return (
    <div className="space-y-8">
      <SelectorVehiculo valor={filtros.vehiculo} resaltar={elegirVehiculo} onCambio={(v) => cambiar({ vehiculo: v })} />

      <div>
        <p className="etiqueta-tabla mb-2">Categorías</p>
        {categorias.cargando && !categorias.datos ? (
          <Esqueleto className="h-60" />
        ) : (
          <ul className="space-y-1">
            {[{ id: "", nombre: "Todas", icono: "nav-buscar" }, ...(categorias.datos ?? [])].map((c) => {
              const activa = (filtros.categoria ?? "") === c.id;
              return (
                <li key={c.id || "todas"}>
                  <button
                    type="button"
                    onClick={() => cambiar({ categoria: c.id || undefined })}
                    aria-pressed={activa}
                    className={cn("flex min-h-11 w-full items-center gap-3 rounded px-2 text-left", activa ? "bg-rojo-suave font-bold text-rojo-oscuro" : "hover:bg-lienzo")}
                  >
                    <Icono nombre={c.icono as NombreIcono} className="h-7 w-7" />
                    <span className="min-w-0 break-words">{c.nombre}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(marcas.length > 0 || filtros.marca) && (
        <div>
          <p className="etiqueta-tabla mb-2">Marca de la pieza</p>
          <div className="flex flex-wrap gap-2">
            {filtros.marca ? (
              <Chip onQuitar={() => cambiar({ marca: undefined })}>{filtros.marca}</Chip>
            ) : (
              marcas.map((m) => (
                <Boton key={m} tamano="sm" onClick={() => cambiar({ marca: m })}>
                  {m}
                </Boton>
              ))
            )}
          </div>
        </div>
      )}

      <fieldset>
        <legend className="etiqueta-tabla mb-2">Existencia</legend>
        <div className="space-y-1">
          {EXISTENCIAS.map((e) => (
            <label key={e.valor || "todas"} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="existencia"
                checked={(filtros.existencia ?? "") === e.valor}
                onChange={() => cambiar({ existencia: e.valor || undefined })}
                className="h-5 w-5 accent-[#ED1821]"
              />
              {e.texto}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function Resultados() {
  const { filtros, cambiar } = useFiltros();
  const [verFiltros, setVerFiltros] = useState(false);
  const clave = JSON.stringify(filtros);
  const busqueda = useDatos(() => fuente.piezas(filtros), [clave]);
  const categorias = useDatos(() => fuente.categorias(), []);
  const datos = busqueda.datos;
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1;
  const marcas = useMemo(() => [...new Set((datos?.piezas ?? []).map((p) => p.marca).filter(Boolean))].sort().slice(0, 12), [datos]);
  const nombreCategoria = categorias.datos?.find((c) => c.id === filtros.categoria)?.nombre;
  const vehiculo = filtros.vehiculo?.split("|").filter(Boolean).join(" ");

  const titulo = filtros.q ? `Resultados para ${filtros.q}` : (nombreCategoria ?? "Catálogo");

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr] xl:grid-cols-[260px_1fr_340px]">
      <aside className="min-w-0">
        <Boton className="lg:hidden" onClick={() => setVerFiltros((v) => !v)} aria-expanded={verFiltros}>
          <SlidersHorizontal className="h-4 w-4" /> {verFiltros ? "Ocultar filtros" : "Filtros y vehículo"}
        </Boton>
        <div className={cn("mt-4 lg:mt-0 lg:block", verFiltros ? "block" : "hidden")}>
          <Filtros marcas={marcas} />
        </div>
      </aside>

      <section className="min-w-0">
        {vehiculo && (
          <div className="mb-4 flex flex-wrap items-center gap-4 bg-menu p-4 text-white sm:p-5">
            <Icono nombre="nav-buscar-vehiculo" className="h-10 w-10 text-white" />
            <div className="min-w-0 flex-1">
              <p className="titular break-words text-2xl">{vehiculo}</p>
              <p className="text-sm text-menu-texto">Mostrando solo piezas compatibles</p>
            </div>
            <Boton variante="oscuro" onClick={() => cambiar({ vehiculo: undefined })}>
              Quitar vehículo
            </Boton>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Titulo nivel={2}>
            {titulo}
            {datos && <span className="text-texto-2"> · {datos.total} resultados</span>}
          </Titulo>
          <div className="flex flex-wrap gap-2">
            {filtros.existencia && <Chip onQuitar={() => cambiar({ existencia: undefined })}>{EXISTENCIAS.find((e) => e.valor === filtros.existencia)?.texto}</Chip>}
            {nombreCategoria && filtros.q && <Chip onQuitar={() => cambiar({ categoria: undefined })}>{nombreCategoria}</Chip>}
          </div>
        </div>

        <div className="mt-4">
          {busqueda.error ? (
            <ErrorCarga texto={busqueda.error} onReintentar={busqueda.reintentar} />
          ) : busqueda.cargando && !datos ? (
            <div className="space-y-2" role="status" aria-label="Cargando piezas">
              {Array.from({ length: 6 }, (_, i) => (
                <Esqueleto key={i} className="h-24" />
              ))}
            </div>
          ) : !datos || datos.piezas.length === 0 ? (
            <Vacio
              titulo="Sin resultados"
              texto="Prueba con el código interno, la referencia de fábrica o menos palabras. También puedes quitar el vehículo o los filtros."
              accion={
                <div className="flex flex-wrap gap-2">
                  <Boton asChild variante="primario">
                    <Link href="/catalogo">Ver todo el catálogo</Link>
                  </Boton>
                  <Boton asChild>
                    <Link href="/pedido-rapido">Pedido rápido por código</Link>
                  </Boton>
                </div>
              }
            />
          ) : (
            <div className={cn("transition-opacity", busqueda.cargando && "opacity-50")} aria-busy={busqueda.cargando}>
              <ul className="divide-y divide-linea border border-linea bg-white">
                {datos.piezas.map((p) => (
                  <li key={p.codigo} className="grid grid-cols-[64px_1fr] gap-x-4 gap-y-3 p-4 md:grid-cols-[72px_minmax(0,1fr)_auto_auto] md:items-center">
                    <Foto src={p.foto} alt={p.nombre} className="h-16 w-16 md:h-[72px] md:w-[72px]" />
                    <div className="min-w-0">
                      <Link href={`/catalogo/${encodeURIComponent(p.codigo)}`} className="break-words font-bold leading-snug hover:underline">
                        {p.nombre}
                      </Link>
                      <p className="mt-1 text-sm text-texto-3">
                        <span className="font-semibold text-texto-2">{p.marca}</span> · {p.codigo}
                        {p.referencia && ` · Ref. ${p.referencia}`}
                      </p>
                      <EtiquetaExistencia existencia={p.existencia} className="mt-1" />
                    </div>
                    <p className="cifra col-start-2 text-xl font-bold md:col-start-auto md:text-right">{rd(p.precio)}</p>
                    <div className="col-start-2 md:col-start-auto md:w-[200px] md:justify-self-end">
                      <AgregarPieza pieza={p} ancho="completo" />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-texto-2">
                  Mostrando {(datos.pagina - 1) * POR_PAGINA + 1} a {Math.min(datos.total, datos.pagina * POR_PAGINA)} de {datos.total}
                </p>
                {paginas > 1 && (
                  <nav aria-label="Páginas" className="flex items-center gap-2">
                    <Boton tamano="icono" aria-label="Página anterior" disabled={datos.pagina <= 1} onClick={() => cambiar({ pagina: datos.pagina - 1 })}>
                      <ChevronLeft className="h-4 w-4" />
                    </Boton>
                    <span className="cifra px-2 font-semibold">
                      {datos.pagina} de {paginas}
                    </span>
                    <Boton tamano="icono" aria-label="Página siguiente" disabled={datos.pagina >= paginas} onClick={() => cambiar({ pagina: datos.pagina + 1 })}>
                      <ChevronRight className="h-4 w-4" />
                    </Boton>
                  </nav>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <aside className="hidden xl:block">
        <div className="sticky top-6">
          <ResumenCarrito />
        </div>
      </aside>
    </div>
  );
}

export default function Catalogo() {
  return (
    <Suspense fallback={<Esqueleto className="h-96" />}>
      <Resultados />
    </Suspense>
  );
}
