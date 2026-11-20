import type { Metadata } from "next";
import { ColaPedidos } from "@/components/consola/cola";

export const metadata: Metadata = { title: "Cola de pedidos" };

export default function Pagina() {
  return <ColaPedidos />;
}
