import type { Metadata } from "next";
import { Solicitudes } from "@/components/clientes/solicitudes";

export const metadata: Metadata = { title: "Solicitudes de registro" };

export default function Pagina() {
  return <Solicitudes />;
}
