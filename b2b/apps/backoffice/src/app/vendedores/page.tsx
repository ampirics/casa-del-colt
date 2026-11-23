import type { Metadata } from "next";
import { Vendedores } from "@/components/vendedores/vendedores";

export const metadata: Metadata = { title: "Vendedores" };

export default function Pagina() {
  return <Vendedores />;
}
