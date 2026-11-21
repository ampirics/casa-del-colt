"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLineaCarrito } from "@/components/pedido/comunes";
import { Totales } from "@/components/pedido/totales";
import { Boton } from "@/components/ui/boton";
import { Cantidad, Esqueleto, EtiquetaExistencia, Foto, Insignia, Titulo, Vacio } from "@/components/ui/piezas";
import type { LineaCarrito, PiezaResumen } from "@/lib/contrato";
import { rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";

// "Guardar para después" es una comodidad de este navegador; el carrito real vive en la API.
const CLAVE_GUARDADAS = "lcdc-web-guardadas";

function leerGuardadas(): { pieza: PiezaResumen; cantidad: number }[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_GUARDADAS) ?? "[]");
  } catch {
    return [];
  }
}

function escribirGuardadas(xs: { pieza: PiezaResumen; cantidad: number }[]) {
  try {
    localStorage.setItem(CLAVE_GUARDADAS, JSON.stringify(xs));
  } catch {
    // Sin almacenamiento no se guarda.
  }
}

function Linea({ linea, onGuardar }: { linea: LineaCarrito; onGuardar: () => void }) {
  const { cambiar, ocupado } = useLineaCarrito(linea.pieza.codigo);
  const p = linea.pieza;
  return (
    <li className="grid grid-cols-[72px_1fr] gap-4 py-5 sm:grid-cols-[96px_1fr_auto_auto]">
      <Foto src={p.foto} alt={p.nombre} className="h-[72px] w-[72px] sm:h-24 sm:w-24" />
      <div className="min-w-0">
        <Link href={`/catalogo/${encodeURIComponent(p.codigo)}`} className="break-words text-lg font-bold leading-snug hover:underline">
          {p.nombre}
        </Link>
        <p className="mt-1 text-sm text-texto-3">
          {p.codigo} · {p.marca}
          {p.referencia && ` · Ref. ${p.referencia}`}
        </p>
        <div className="mt-1">
          {linea.por_confirmar ? <Insignia clase="bg-aviso-suave text-aviso">Por confirmar · sin existencia suficiente hoy</Insignia> : <EtiquetaExistencia existencia={p.existencia} />}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-2">
          <button type="button" onClick={() => cambiar(0)} disabled={ocupado} className="h-11 px-1 font-semibold hover:text-rojo-oscuro hover:underline">
            Eliminar
          </button>
          <button type="button" onClick={onGuardar} disabled={ocupado} className="h-11 px-1 font-semibold hover:underline">
            Guardar para después
          </button>
        </div>
      </div>
      <div className="col-start-2 sm:col-start-auto sm:text-right">
        <Cantidad valor={linea.cantidad} onCambio={cambiar} deshabilitado={ocupado} etiqueta={`Cantidad de ${p.nombre}`} />
        <p className="cifra mt-1 text-sm text-texto-3">{rd(p.precio)} c/u</p>
      </div>
      <p className="cifra col-start-2 text-xl font-bold sm:col-start-auto sm:min-w-[120px] sm:text-right">{rd(linea.subtotal)}</p>
    </li>
  );
}

export default function PaginaCarrito() {
  const { carrito, agregar } = usePortal();
  const [guardadas, setGuardadas] = useState<{ pieza: PiezaResumen; cantidad: number }[]>([]);
  useEffect(() => {
    setGuardadas(leerGuardadas());
  }, []);

  const quitarDeLinea = useLineaCarritoQuitar();

  const guardar = async (l: LineaCarrito) => {
    const nuevas = [...guardadas.filter((g) => g.pieza.codigo !== l.pieza.codigo), { pieza: l.pieza, cantidad: l.cantidad }];
    setGuardadas(nuevas);
    escribirGuardadas(nuevas);
    await quitarDeLinea(l.pieza.codigo);
  };

  const mover = async (g: { pieza: PiezaResumen; cantidad: number }) => {
    const c = await agregar(g.pieza.codigo, g.cantidad, g.pieza.nombre);
    if (!c) return;
    const nuevas = guardadas.filter((x) => x.pieza.codigo !== g.pieza.codigo);
    setGuardadas(nuevas);
    escribirGuardadas(nuevas);
  };

  if (!carrito) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]" role="status" aria-label="Cargando carrito">
        <div className="space-y-3">
          <Esqueleto className="h-12 w-64" />
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-28" />
          ))}
        </div>
        <Esqueleto className="h-80" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <section className="min-w-0">
          <Titulo>
            Carrito · {carrito.lineas.length} {carrito.lineas.length === 1 ? "línea" : "líneas"}
          </Titulo>
          <p className="mt-2 text-texto-2">Despacho desde el almacén Duarte.</p>
          <div className="mt-4">
            {carrito.lineas.length === 0 ? (
              <Vacio
                titulo="Tu carrito está vacío"
                texto="Agrega piezas desde el catálogo o escribe los códigos en el pedido rápido."
                accion={
                  <div className="flex flex-wrap gap-2">
                    <Boton asChild variante="rojo">
                      <Link href="/catalogo">Ir al catálogo</Link>
                    </Boton>
                    <Boton asChild>
                      <Link href="/pedido-rapido">Pedido rápido</Link>
                    </Boton>
                  </div>
                }
              />
            ) : (
              <ul className="divide-y divide-linea border border-linea bg-white px-4 sm:px-6">
                {carrito.lineas.map((l) => (
                  <Linea key={l.pieza.codigo} linea={l} onGuardar={() => guardar(l)} />
                ))}
              </ul>
            )}
          </div>
        </section>

        {carrito.lineas.length > 0 && (
          <aside>
            <div className="sticky top-6 border-2 border-tinta bg-white p-5 sm:p-6">
              <Totales carrito={carrito} />
              <div className="mt-5 space-y-3">
                <Boton asChild variante="rojo" tamano="lg" ancho="completo">
                  <Link href="/checkout">Continuar al pedido</Link>
                </Boton>
                <Boton asChild tamano="lg" ancho="completo">
                  <Link href="/catalogo">Seguir comprando</Link>
                </Boton>
              </div>
            </div>
          </aside>
        )}
      </div>

      {guardadas.length > 0 && (
        <section>
          <h2 className="text-lg font-bold">Guardado para después · {guardadas.length}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {guardadas.map((g) => (
              <div key={g.pieza.codigo} className="flex items-center gap-3 border border-linea bg-white p-3">
                <Foto src={g.pieza.foto} alt={g.pieza.nombre} className="h-16 w-16" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words font-bold">{g.pieza.nombre}</p>
                  <p className="cifra text-sm text-texto-2">
                    {g.cantidad} × {rd(g.pieza.precio)}
                  </p>
                </div>
                <Boton tamano="sm" onClick={() => mover(g)}>
                  Mover al carrito
                </Boton>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function useLineaCarritoQuitar() {
  const { setCarrito, avisar } = usePortal();
  return async (codigo: string) => {
    try {
      setCarrito(await fuente.quitarLinea(codigo));
    } catch (e) {
      avisar({ tono: "error", titulo: "No se pudo quitar", texto: (e as Error).message });
    }
  };
}
