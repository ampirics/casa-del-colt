"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Boton } from "@/components/ui/boton";
import { Vacio } from "@/components/ui/piezas";
import { usePortal } from "@/lib/portal";

/** Cuenta, facturas y pagos son solo del dueño de la tienda. */
export function SoloDueno({ children }: { children: ReactNode }) {
  const { esDueno } = usePortal();
  if (esDueno) return <>{children}</>;
  return (
    <Vacio
      titulo="Esta sección es del dueño de la tienda"
      texto="Con tu usuario de comprador puedes ver el catálogo y hacer pedidos. Pídele al dueño lo de crédito, facturas y pagos."
      accion={
        <Boton asChild variante="primario">
          <Link href="/catalogo">Ir al catálogo</Link>
        </Boton>
      }
    />
  );
}
