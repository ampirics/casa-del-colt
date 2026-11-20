import type { Metadata } from "next";
import { SimuladorWhatsApp } from "@/components/whatsapp/simulador";

export const metadata: Metadata = { title: "WhatsApp simulado" };

export default function Pagina() {
  return <SimuladorWhatsApp />;
}
