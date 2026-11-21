import { Insignia } from "@/components/ui/piezas";
import type { Factura } from "@/lib/contrato";
import { fechaAIso, fechaCorta } from "@/lib/formato";

export const fechaDoc = (fecha: string) => fechaCorta(fechaAIso(fecha));

export function nombreDocumento(f: Factura) {
  return `${f.tipo === "factura" ? "Factura" : "Nota de crédito"} ${f.numero}`;
}

export function EstadoFactura({ factura }: { factura: Factura }) {
  if (factura.tipo === "nota_credito") return <Insignia clase="bg-exito-suave text-exito">Aplicada</Insignia>;
  if (factura.estado === "vencida") return <Insignia clase="bg-rojo-suave text-rojo-oscuro">Vencida</Insignia>;
  if (factura.estado === "pagada") return <Insignia clase="bg-exito-suave text-exito">Pagada</Insignia>;
  return <Insignia clase="bg-linea-suave text-tinta">Al día</Insignia>;
}
