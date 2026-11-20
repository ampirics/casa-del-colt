import type { Metadata } from "next";
import { Bitacora } from "@/components/bitacora/bitacora";

export const metadata: Metadata = { title: "Bitácora SAP" };

export default function Pagina() {
  return <Bitacora />;
}
