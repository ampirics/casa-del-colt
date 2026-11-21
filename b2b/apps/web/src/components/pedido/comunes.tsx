"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Cantidad, ESTADOS, EstadoDePedido, EtiquetaExistencia, Foto } from "@/components/ui/piezas";
import type { EstadoPedido, Pedido, PiezaResumen } from "@/lib/contrato";
import { cuando, fechaCorta, hora, rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

export const CANAL: Record<Pedido["canal"], string> = { app: "App", web: "Web", whatsapp: "WhatsApp" };

export function useLineaCarrito(codigo: string) {
  const { carrito, setCarrito, avisar } = usePortal();
  const linea = carrito?.lineas.find((l) => l.pieza.codigo === codigo);
  const [ocupado, setOcupado] = useState(false);
  const cambiar = async (cantidad: number) => {
    setOcupado(true);
    try {
      setCarrito(cantidad <= 0 ? await fuente.quitarLinea(codigo) : await fuente.ponerLinea(codigo, cantidad));
    } catch (e) {
      avisar({ tono: "error", titulo: "No se pudo cambiar el carrito", texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };
  return { linea, cambiar, ocupado };
}

/** Agregar al carrito; si ya está, muestra la cantidad para cambiarla ahí mismo. */
export function AgregarPieza({ pieza, cantidadInicial = 1, ancho = "auto" }: { pieza: PiezaResumen; cantidadInicial?: number; ancho?: "auto" | "completo" }) {
  const { agregar } = usePortal();
  const { linea, cambiar, ocupado } = useLineaCarrito(pieza.codigo);
  const [agregando, setAgregando] = useState(false);
  if (linea) {
    return (
      <div className={cn("flex items-center gap-2", ancho === "completo" && "justify-between")}>
        <Cantidad valor={linea.cantidad} onCambio={cambiar} deshabilitado={ocupado} etiqueta={`Cantidad de ${pieza.nombre}`} />
        <button type="button" aria-label={`Quitar ${pieza.nombre} del carrito`} onClick={() => cambiar(0)} className="flex h-11 w-11 items-center justify-center text-texto-3 hover:text-rojo">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  }
  return (
    <Boton
      variante={pieza.existencia === "sin" ? "secundario" : "rojo"}
      ancho={ancho}
      cargando={agregando}
      onClick={async () => {
        setAgregando(true);
        await agregar(pieza.codigo, cantidadInicial, pieza.nombre);
        setAgregando(false);
      }}
    >
      <Plus className="h-4 w-4" />
      {pieza.existencia === "sin" ? "Pedir por confirmar" : "Agregar"}
    </Boton>
  );
}

export function TarjetaPieza({ pieza, detalle }: { pieza: PiezaResumen; detalle?: string }) {
  return (
    <article className="flex min-w-0 flex-col border border-linea bg-white p-3">
      <Link href={`/catalogo/${encodeURIComponent(pieza.codigo)}`} className="group block">
        <Foto src={pieza.foto} alt={pieza.nombre} className="aspect-[4/3] w-full border-0 bg-lienzo" />
        <h3 className="mt-3 line-clamp-2 min-h-[2.75rem] break-words font-bold leading-snug group-hover:underline">{pieza.nombre}</h3>
      </Link>
      <p className="mt-1 truncate text-sm text-texto-3">
        {pieza.marca} · {pieza.referencia || pieza.codigo}
      </p>
      {detalle && <p className="text-xs text-texto-3">{detalle}</p>}
      <p className="cifra mt-2 text-xl font-bold">{rd(pieza.precio)}</p>
      <EtiquetaExistencia existencia={pieza.existencia} className="mt-1 text-xs" />
      <div className="mt-auto pt-3">
        <AgregarPieza pieza={pieza} ancho="completo" />
      </div>
    </article>
  );
}

const PASOS: EstadoPedido[] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];

/** Línea de tiempo del pedido a partir de su historial. */
export function LineaTiempo({ pedido }: { pedido: Pedido }) {
  const fechas = new Map(pedido.historial.map((h) => [h.estado, h.fecha]));
  const pasos: EstadoPedido[] =
    pedido.estado === "rechazado"
      ? ["recibido", "rechazado"]
      : pedido.estado === "en_espera_de_credito" || fechas.has("en_espera_de_credito")
        ? ["recibido", "en_espera_de_credito", ...PASOS.slice(1)]
        : PASOS;
  const actual = pasos.indexOf(pedido.estado);
  return (
    <ol className="relative">
      {pasos.map((estado, i) => {
        const hecho = i < actual || (i === actual && estado === "entregado");
        const enCurso = i === actual && !hecho;
        const fecha = fechas.get(estado);
        return (
          <li key={estado} className="relative flex gap-4 pb-6 last:pb-0">
            {i < pasos.length - 1 && <span className={cn("absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5", i < actual ? "bg-tinta" : "bg-linea")} aria-hidden="true" />}
            <span
              className={cn(
                "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2",
                hecho && "border-tinta bg-tinta text-white",
                enCurso && "border-rojo bg-rojo",
                !hecho && !enCurso && "border-linea-fuerte bg-white",
              )}
              aria-hidden="true"
            >
              {hecho && <Check className="h-4 w-4" />}
              {enCurso && <span className="h-2.5 w-2.5 rounded-full bg-white" />}
            </span>
            <div className="min-w-0">
              <p className={cn("font-bold", enCurso && "italic", !hecho && !enCurso && "font-medium text-texto-3")}>
                {ESTADOS[estado].texto}
                <span className="sr-only">{hecho ? " (hecho)" : enCurso ? " (en curso)" : " (pendiente)"}</span>
              </p>
              {fecha && (
                <p className={cn("text-sm", enCurso ? "text-rojo-fuerte" : "text-texto-3")}>
                  {fechaCorta(fecha)} · {hora(fecha)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function useRepetir() {
  const { carrito, setCarrito, avisar } = usePortal();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const repetir = async (pedido: Pedido) => {
    setOcupado(pedido.id);
    try {
      let c = carrito;
      for (const l of pedido.lineas) {
        const actual = c?.lineas.find((x) => x.pieza.codigo === l.pieza.codigo)?.cantidad ?? 0;
        c = await fuente.ponerLinea(l.pieza.codigo, actual + l.cantidad);
      }
      if (c) setCarrito(c);
      avisar({ tono: "exito", titulo: `Pedido ${pedido.id} en el carrito`, texto: `${pedido.lineas.length} líneas agregadas.` });
    } catch (e) {
      avisar({ tono: "error", titulo: "No se pudo repetir el pedido", texto: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };
  return { repetir, ocupado };
}

export function TablaPedidos({ pedidos, ahora }: { pedidos: Pedido[]; ahora: string }) {
  const { repetir, ocupado } = useRepetir();
  return (
    <div className="relative overflow-x-auto border border-linea bg-white">
      <table className="w-full min-w-[720px] text-left">
        <thead className="bg-lienzo">
          <tr className="[&>th]:px-4 [&>th]:py-3">
            <th className="etiqueta-tabla">Pedido</th>
            <th className="etiqueta-tabla">Fecha</th>
            <th className="etiqueta-tabla">Canal</th>
            <th className="etiqueta-tabla text-right">Líneas</th>
            <th className="etiqueta-tabla text-right">Total</th>
            <th className="etiqueta-tabla">Estado</th>
            <th className="etiqueta-tabla">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-linea">
          {pedidos.map((p) => (
            <tr key={p.id} className="[&>td]:px-4 [&>td]:py-3">
              <td className="font-semibold">
                <Link href={`/pedidos/${encodeURIComponent(p.id)}`} className="hover:underline">
                  {p.id}
                </Link>
              </td>
              <td className="whitespace-nowrap">{cuando(p.recibido, ahora)}</td>
              <td>{CANAL[p.canal]}</td>
              <td className="cifra text-right">{p.lineas.length}</td>
              <td className="cifra whitespace-nowrap text-right font-bold">{rd(p.total)}</td>
              <td>
                <EstadoDePedido estado={p.estado} />
              </td>
              <td>
                <div className="flex justify-end gap-2">
                  <Boton asChild tamano="sm">
                    <Link href={`/pedidos/${encodeURIComponent(p.id)}`}>Ver</Link>
                  </Boton>
                  <Boton tamano="sm" variante="primario" cargando={ocupado === p.id} onClick={() => repetir(p)}>
                    Repetir
                  </Boton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Piezas que la tienda más pide, sacadas de sus pedidos. */
export function comprasFrecuentes(pedidos: Pedido[], cuantas = 5) {
  const veces = new Map<string, { pieza: PiezaResumen; veces: number; unidades: number }>();
  for (const p of pedidos) {
    for (const l of p.lineas) {
      const x = veces.get(l.pieza.codigo) ?? { pieza: l.pieza, veces: 0, unidades: 0 };
      x.veces += 1;
      x.unidades += l.cantidad;
      veces.set(l.pieza.codigo, x);
    }
  }
  return [...veces.values()].sort((a, b) => b.veces - a.veces || b.unidades - a.unidades).slice(0, cuantas);
}
