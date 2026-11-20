import type { Metadata } from "next";
import { Pagos } from "@/components/pagos/pagos";

export const metadata: Metadata = { title: "Pagos por validar" };

export default function Pagina() {
  return <Pagos />;
}
