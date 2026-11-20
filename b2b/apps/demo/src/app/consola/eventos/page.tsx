import type { Metadata } from "next";
import { RegistroEventos } from "@/components/consola/eventos";

export const metadata: Metadata = { title: "Eventos" };

export default function Pagina() {
  return <RegistroEventos />;
}
