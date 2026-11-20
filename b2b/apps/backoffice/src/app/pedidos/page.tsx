import type { Metadata } from "next";
import { BandejaPedidos } from "@/components/pedidos/bandeja";

export const metadata: Metadata = { title: "Bandeja de pedidos" };

export default function Pagina() {
  return <BandejaPedidos />;
}
