import type { Metadata } from "next";
import { Catalogo } from "@/components/catalogo/catalogo";

export const metadata: Metadata = { title: "Catálogo (SAP)" };

export default function Pagina() {
  return <Catalogo />;
}
