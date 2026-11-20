import type { Metadata } from "next";
import { PanelControl } from "@/components/consola/control";

export const metadata: Metadata = { title: "Panel de control" };

export default function Pagina() {
  return <PanelControl />;
}
