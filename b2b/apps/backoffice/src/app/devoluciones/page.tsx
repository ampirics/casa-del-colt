import type { Metadata } from "next";
import { Devoluciones } from "@/components/devoluciones/devoluciones";

export const metadata: Metadata = { title: "Devoluciones" };

export default function Pagina() {
  return <Devoluciones />;
}
