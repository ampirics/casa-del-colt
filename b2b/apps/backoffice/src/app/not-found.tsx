import Link from "next/link";
import { EstadoVacio } from "@/components/ui/datos";
import { Boton } from "@/components/ui/boton";

export default function NoEncontrada() {
  return (
    <EstadoVacio
      icono="nav-buscar"
      titulo="Esta página no existe"
      texto="Puede que el enlace esté viejo. Todo el módulo Mayoreo está en el menú de la izquierda."
      accion={
        <Boton asChild variante="primario">
          <Link href="/">Ir al dashboard</Link>
        </Boton>
      }
    />
  );
}
