import type { Metadata } from "next";
import { BandejaCorreo } from "@/components/consola/correo";

export const metadata: Metadata = { title: "Correo" };

export default function Pagina() {
  return <BandejaCorreo />;
}
