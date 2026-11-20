import type { Metadata } from "next";
import { Aprobaciones } from "@/components/credito/aprobaciones";

export const metadata: Metadata = { title: "Aprobaciones de crédito" };

export default function Pagina() {
  return <Aprobaciones />;
}
