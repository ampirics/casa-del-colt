import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorApi } from "@/api";

interface Resultado<T> {
  datos: T | null;
  error: Error | null;
  clave: string | null;
}

export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[] = []) {
  const clave = JSON.stringify(deps);
  const [r, setR] = useState<Resultado<T>>({ datos: null, error: null, clave: null });
  const [manual, setManual] = useState(false);
  const funcion = useRef(cargar);
  const turno = useRef(0);

  useEffect(() => {
    funcion.current = cargar;
  });

  const ejecutar = useCallback(async (para: string) => {
    const mio = ++turno.current;
    try {
      const datos = await funcion.current();
      if (mio === turno.current) setR({ datos, error: null, clave: para });
    } catch (e) {
      if (mio === turno.current) setR((previo) => ({ datos: previo.datos, error: e as Error, clave: para }));
    }
  }, []);

  useEffect(() => {
    ejecutar(clave);
  }, [clave, ejecutar]);

  const recargar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setManual(true);
      await ejecutar(clave);
      if (!silencioso) setManual(false);
    },
    [clave, ejecutar]
  );

  const cargando = manual || r.clave !== clave;
  const error = cargando ? null : r.error;
  return { datos: r.datos, cargando, error, recargar, sinConexion: error instanceof ErrorApi && error.codigo === "sin_conexion" };
}
