"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TablaPedidos } from "@/components/pedido/comunes";
import { Boton } from "@/components/ui/boton";
import { Cargando, ErrorCarga, Titulo, Vacio } from "@/components/ui/piezas";
import type { EstadoPedido } from "@/lib/contrato";
import { fuente, useDatos } from "@/lib/portal";
import { cn } from "@/lib/utils";

const FILTROS: { valor: "todos" | "abiertos" | EstadoPedido; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "abiertos", texto: "En curso" },
  { valor: "en_espera_de_credito", texto: "En espera de crédito" },
  { valor: "despachado", texto: "Despachados" },
  { valor: "entregado", texto: "Entregados" },
];

export default function MisPedidos() {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["valor"]>("todos");
  const pedidos = useDatos(() => fuente.pedidos(), []);
  const ahora = useMemo(() => new Date().toISOString(), []);
  const lista = (pedidos.datos ?? []).filter((p) =>
    filtro === "todos" ? true : filtro === "abiertos" ? !["entregado", "rechazado"].includes(p.estado) : p.estado === filtro,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Titulo>Mis pedidos</Titulo>
          <p className="mt-2 text-texto-2">Los de la app, la web y WhatsApp, con su estado en el almacén.</p>
        </div>
        <Boton asChild variante="rojo">
          <Link href="/pedido-rapido">Nuevo pedido rápido</Link>
        </Boton>
      </div>

      <div role="tablist" aria-label="Filtrar pedidos" className="flex gap-2 overflow-x-auto">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            role="tab"
            type="button"
            aria-selected={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
            className={cn("h-11 shrink-0 rounded-md border px-4 font-semibold", filtro === f.valor ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-white hover:border-tinta")}
          >
            {f.texto}
          </button>
        ))}
      </div>

      {pedidos.error ? (
        <ErrorCarga texto={pedidos.error} onReintentar={pedidos.reintentar} />
      ) : pedidos.cargando && !pedidos.datos ? (
        <Cargando filas={5} />
      ) : lista.length === 0 ? (
        <Vacio
          titulo={filtro === "todos" ? "Aún no tienes pedidos" : "No hay pedidos con ese estado"}
          texto={filtro === "todos" ? "Cuando envíes uno, aquí verás su seguimiento." : "Prueba con otro filtro."}
          accion={
            filtro === "todos" ? (
              <Boton asChild variante="rojo">
                <Link href="/catalogo">Ir al catálogo</Link>
              </Boton>
            ) : undefined
          }
        />
      ) : (
        <TablaPedidos pedidos={lista} ahora={ahora} />
      )}
    </div>
  );
}
