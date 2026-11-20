import type { Metadata } from "next";
import { Demanda } from "@/components/reportes/demanda";

export const metadata: Metadata = { title: "Demanda no atendida" };

export default function Pagina() {
  return <Demanda />;
}
