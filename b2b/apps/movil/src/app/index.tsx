import { Redirect } from "expo-router";
import { useSesion } from "@/estado/almacenes";

export default function Entrada() {
  const sesion = useSesion((s) => s.sesion);
  return <Redirect href={sesion ? "/inicio" : "/bienvenida"} />;
}
