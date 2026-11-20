"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { EstadoVacio } from "@/components/ui/datos";
import { Boton } from "@/components/ui/boton";
import { AprobacionCompleta } from "./aprobacion";
import { useDemo } from "@/datos/demo";

export function Aprobaciones() {
  const { estado } = useDemo();
  const { pedido, fijarLista } = usePaneles();
  const regla = estado.reglas.find((r) => r.clave === "sobre_limite");
  const espera = useMemo(() => estado.pedidos.filter((p) => p.estado === "en_espera_de_credito"), [estado.pedidos]);
  const pagos = estado.pagos.filter((p) => p.estado === "por_validar").length;

  useEffect(() => {
    fijarLista(espera.map((p) => p.id));
  }, [espera, fijarLista]);
  useEffect(() => () => fijarLista([]), [fijarLista]);

  return (
    <>
      <Encabezado
        titulo="Aprobaciones de crédito"
        subtitulo={`Pedidos que pasan el límite. Regla actual: «${regla ? regla.etiquetas[regla.valor].toLowerCase() : "en espera"}»${regla?.valor === "en_espera" ? " (no bloquear)" : ""}.`}
        acciones={
          pagos > 0 && (
            <Boton asChild>
              <Link href="/pagos">
                {pagos} pago{pagos === 1 ? "" : "s"} por validar
              </Link>
            </Boton>
          )
        }
      />
      <ul className="space-y-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {espera.map((p) => (
            <AprobacionCompleta key={p.id} pedido={p} enfocada={pedido === p.id} />
          ))}
        </AnimatePresence>
      </ul>
      {espera.length === 0 && (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio
            icono="est-aprobado"
            titulo="Nada espera por crédito"
            texto="Cuando un pedido pase el límite disponible de una tienda, aparece aquí con su uso del límite y sus facturas vencidas."
            accion={
              <Boton asChild variante="primario">
                <Link href="/pedidos">Ir a la bandeja</Link>
              </Boton>
            }
          />
        </div>
      )}
    </>
  );
}
