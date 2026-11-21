"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, Plus } from "lucide-react";
import { Icono } from "@/components/marca/icono";
import { LineasVelocidad } from "@/components/marca/lineas";
import { useLineaCarrito } from "@/components/pedido/comunes";
import { Boton } from "@/components/ui/boton";
import { Cantidad, ErrorCarga, Esqueleto, EtiquetaExistencia, Foto, Vacio } from "@/components/ui/piezas";
import type { PiezaDetalle, PiezaResumen } from "@/lib/contrato";
import { rd } from "@/lib/formato";
import { fuente, useDatos, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

function Galeria({ pieza }: { pieza: PiezaDetalle }) {
  const fotos = pieza.fotos.length ? pieza.fotos : pieza.foto ? [pieza.foto] : [];
  const [actual, setActual] = useState(0);
  useEffect(() => {
    setActual(0);
  }, [pieza.codigo]);
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {fotos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto sm:w-24 sm:flex-col">
          {fotos.map((f, i) => (
            <button
              key={f}
              type="button"
              onClick={() => setActual(i)}
              aria-label={`Foto ${i + 1}`}
              aria-pressed={i === actual}
              className={cn("shrink-0 border-2", i === actual ? "border-rojo" : "border-transparent")}
            >
              <Foto src={f} alt="" className="h-20 w-20 sm:h-[88px] sm:w-[88px]" />
            </button>
          ))}
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <LineasVelocidad className="absolute left-4 top-4 z-10 h-6 w-14" />
        <Foto src={fotos[actual] ?? null} alt={pieza.nombre} className="aspect-square w-full bg-white" />
      </div>
    </div>
  );
}

function Compra({ pieza }: { pieza: PiezaDetalle }) {
  const router = useRouter();
  const { agregar } = usePortal();
  const { linea, cambiar, ocupado } = useLineaCarrito(pieza.codigo);
  const [cantidad, setCantidad] = useState(1);
  const [enviando, setEnviando] = useState(false);
  const total = pieza.almacenes.reduce((a, x) => a + x.cantidad, 0);
  const faltan = cantidad > total;

  const agregarAhora = async (luego?: () => void) => {
    setEnviando(true);
    let ok = true;
    if (linea) await cambiar(linea.cantidad + cantidad);
    else ok = !!(await agregar(pieza.codigo, cantidad, pieza.nombre));
    setEnviando(false);
    if (ok && luego) luego();
  };

  return (
    <div className="border-2 border-tinta bg-white p-5 sm:p-6">
      <p className="font-semibold text-texto-2">{pieza.marca}</p>
      <p className="cifra mt-2 text-4xl font-bold">{rd(pieza.precio)}</p>
      <p className="mt-1 text-sm text-texto-3">Tu precio de lista · ITBIS no incluido</p>
      <p className={cn("titular mt-4 text-xl", total <= 5 ? "text-rojo-fuerte" : "text-exito")}>
        {total === 0 ? "Sin existencia hoy" : total <= 5 ? `Solo quedan ${total}` : `${total} disponibles`}
      </p>
      <ul className="mt-3 space-y-2">
        {pieza.almacenes.map((a) => (
          <li key={a.almacen} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <Icono nombre="est-despachado" className="h-6 w-6" />
              {a.almacen}
              {a.almacen === "Duarte" && <span className="text-sm text-texto-3">(despacho)</span>}
            </span>
            <span className="cifra font-bold">{a.cantidad} und.</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-linea pt-5">
        <span className="font-bold">Cantidad</span>
        <Cantidad valor={cantidad} onCambio={setCantidad} etiqueta="Cantidad a agregar" />
      </div>
      {faltan && <p className="mt-3 bg-aviso-suave px-3 py-2 text-sm text-aviso">Pides más de lo que hay. Lo que falte entra por confirmar y el almacén te avisa.</p>}
      {linea && (
        <p className="mt-3 text-sm text-texto-2">
          Ya tienes {linea.cantidad} en el carrito. Se suman.
        </p>
      )}
      <div className="mt-5 space-y-3">
        <Boton variante="rojo" tamano="lg" ancho="completo" cargando={enviando || ocupado} onClick={() => agregarAhora()}>
          <Icono nombre="nav-carrito" className="h-6 w-6 text-white" />
          <span className="truncate">Agregar · {rd(pieza.precio * cantidad)}</span>
        </Boton>
        <Boton variante="primario" tamano="lg" ancho="completo" disabled={enviando} onClick={() => agregarAhora(() => router.push("/checkout"))}>
          Comprar ahora
        </Boton>
      </div>
    </div>
  );
}

function Mini({ pieza }: { pieza: PiezaResumen }) {
  const { agregar } = usePortal();
  return (
    <div className="flex min-w-0 items-center gap-3 border border-linea bg-white p-3">
      <Foto src={pieza.foto} alt={pieza.nombre} className="h-16 w-16" />
      <div className="min-w-0 flex-1">
        <Link href={`/catalogo/${encodeURIComponent(pieza.codigo)}`} className="line-clamp-2 break-words font-bold leading-snug hover:underline">
          {pieza.nombre}
        </Link>
        <p className="cifra font-bold">{rd(pieza.precio)}</p>
      </div>
      <Boton tamano="icono" variante="primario" aria-label={`Agregar ${pieza.nombre}`} onClick={() => agregar(pieza.codigo, 1, pieza.nombre)}>
        <Plus className="h-4 w-4" />
      </Boton>
    </div>
  );
}

export default function DetallePieza() {
  const { codigo } = useParams<{ codigo: string }>();
  const router = useRouter();
  const { datos: pieza, error, cargando, reintentar } = useDatos(() => fuente.pieza(decodeURIComponent(codigo)), [codigo]);

  if (error) {
    return error.includes("No encontramos") || error.includes("no existe") ? (
      <Vacio
        titulo="Esa pieza no está en el catálogo"
        texto={`No encontramos el código ${decodeURIComponent(codigo)}.`}
        accion={
          <Boton asChild variante="primario">
            <Link href="/catalogo">Volver al catálogo</Link>
          </Boton>
        }
      />
    ) : (
      <ErrorCarga texto={error} onReintentar={reintentar} />
    );
  }
  if (cargando || !pieza) {
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_380px]" role="status" aria-label="Cargando pieza">
        <Esqueleto className="aspect-square" />
        <div className="space-y-4">
          <Esqueleto className="h-12 w-3/4" />
          <Esqueleto className="h-6 w-1/2" />
          <Esqueleto className="h-48" />
        </div>
        <Esqueleto className="h-96" />
      </div>
    );
  }

  const opciones = [pieza, ...pieza.alternativas.filter((a) => a.codigo !== pieza.codigo)];

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => router.back()} className="flex h-11 items-center gap-1 font-semibold text-texto-2 hover:text-tinta">
        <ChevronLeft className="h-4 w-4" /> Volver
      </button>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_380px]">
        <Galeria pieza={pieza} />

        <div className="min-w-0 space-y-8">
          <div>
            <h1 className="titular break-words text-3xl leading-tight lg:text-4xl">{pieza.nombre}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="cifra bg-lienzo px-3 py-1.5 font-bold">{pieza.codigo}</span>
              {pieza.referencia && <span className="text-texto-2">Ref. {pieza.referencia}</span>}
              <EtiquetaExistencia existencia={pieza.existencia} />
            </div>
          </div>

          <div className="xl:hidden">
            <Compra pieza={pieza} />
          </div>

          {opciones.length > 1 && (
            <section>
              <h2 className="text-lg font-bold">Elige la marca</h2>
              <p className="text-sm text-texto-2">Original y reemplazos para la misma pieza.</p>
              <div className="mt-3 grid grid-cols-2 gap-3 2xl:grid-cols-3">
                {opciones.map((o) => {
                  const actual = o.codigo === pieza.codigo;
                  return (
                    <Link
                      key={o.codigo}
                      href={`/catalogo/${encodeURIComponent(o.codigo)}`}
                      aria-current={actual ? "page" : undefined}
                      className={cn("flex min-w-0 flex-col border-2 bg-white p-3", actual ? "border-rojo" : "border-linea hover:border-linea-fuerte")}
                    >
                      <Foto src={o.foto} alt={o.nombre} className="aspect-[4/3] w-full border-0" />
                      <p className="mt-2 truncate font-bold">{o.marca}</p>
                      <p className="line-clamp-2 break-words text-sm text-texto-3">{o.nombre}</p>
                      <p className="cifra mt-1 text-lg font-bold">{rd(o.precio)}</p>
                      <EtiquetaExistencia existencia={o.existencia} className="text-xs" />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-bold">Compatibilidad</h2>
            {pieza.compatibilidad.length === 0 ? (
              <p className="mt-2 text-texto-2">Pieza genérica: no depende del vehículo.</p>
            ) : (
              <ul className="mt-3 divide-y divide-linea border border-linea bg-white">
                {pieza.compatibilidad.map((c) => (
                  <li key={c} className="flex items-center gap-3 px-4 py-3">
                    <Icono nombre="nav-buscar-vehiculo" className="h-6 w-6" />
                    <span className="break-words">{c}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {pieza.se_compra_con.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Se compra junto con</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {pieza.se_compra_con.map((p) => (
                  <Mini key={p.codigo} pieza={p} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="hidden xl:block">
          <div className="sticky top-6">
            <Compra pieza={pieza} />
          </div>
        </aside>
      </div>
    </div>
  );
}
