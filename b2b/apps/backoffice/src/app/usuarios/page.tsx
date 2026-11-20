import type { Metadata } from "next";
import { Usuarios } from "@/components/usuarios/usuarios";

export const metadata: Metadata = { title: "Usuarios y roles" };

export default function Pagina() {
  return <Usuarios />;
}
