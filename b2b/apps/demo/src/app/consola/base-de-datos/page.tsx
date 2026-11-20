import type { Metadata } from "next";
import { VisorBaseDatos } from "@/components/consola/base-datos";

export const metadata: Metadata = { title: "Base de datos" };

export default function Pagina() {
  return <VisorBaseDatos />;
}
