import type { EstadoPedido } from "@/lib/contrato";

export const ESTADOS_TEXTO: Record<EstadoPedido, string> = {
  recibido: "Recibido",
  en_espera_de_credito: "En espera de crédito",
  aprobado: "Aprobado",
  en_preparacion: "En preparación",
  despachado: "Despachado",
  entregado: "Entregado",
  rechazado: "Rechazado",
};
