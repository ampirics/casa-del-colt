import type { Metadata } from "next";
import { Pasarela } from "@/components/consola/pasarela";

export const metadata: Metadata = { title: "Pasarela de pago" };

export default function Pagina() {
  return <Pasarela />;
}
