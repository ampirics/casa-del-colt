import type { Metadata } from "next";
import { Reportes } from "@/components/reportes/reportes";

export const metadata: Metadata = { title: "Reportes" };

export default function Pagina() {
  return <Reportes />;
}
