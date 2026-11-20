import type { Metadata } from "next";
import { MapaEntorno } from "@/components/consola/mapa";

export const metadata: Metadata = { title: "Mapa del entorno" };

export default function Pagina() {
  return <MapaEntorno />;
}
