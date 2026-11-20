"use client";

import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Tipo = "pedido" | "cliente";
type Abiertos = Record<Tipo, string | null>;

interface ValorPaneles extends Abiertos {
  abrir: (tipo: Tipo, id: string) => void;
  cerrar: (tipo: Tipo) => void;
  lista: string[];
  fijarLista: (ids: string[]) => void;
}

const Contexto = createContext<ValorPaneles | null>(null);

function Sincronizar({ fijar }: { fijar: (a: Abiertos) => void }) {
  const params = useSearchParams();
  useEffect(() => {
    fijar({ pedido: params.get("pedido"), cliente: params.get("cliente") });
  }, [params, fijar]);
  return null;
}

export function ProveedorPaneles({ children }: { children: ReactNode }) {
  const [abiertos, setAbiertos] = useState<Abiertos>({ pedido: null, cliente: null });
  const [lista, setLista] = useState<string[]>([]);
  const router = useRouter();
  const ruta = usePathname();

  const fijar = useCallback((a: Abiertos) => setAbiertos(a), []);
  const fijarLista = useCallback(
    (ids: string[]) => setLista((previa) => (previa.length === ids.length && previa.every((id, i) => id === ids[i]) ? previa : ids)),
    [],
  );

  const actualizar = useCallback(
    (cambios: Partial<Abiertos>) => {
      const params = new URLSearchParams(window.location.search);
      for (const [clave, valor] of Object.entries(cambios)) {
        if (valor) params.set(clave, valor);
        else params.delete(clave);
      }
      setAbiertos((previo) => ({ ...previo, ...cambios }));
      const consulta = params.toString();
      router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false });
    },
    [router, ruta],
  );

  const valor = useMemo<ValorPaneles>(
    () => ({
      ...abiertos,
      abrir: (tipo, id) => actualizar(tipo === "pedido" ? { pedido: id, cliente: null } : { cliente: id, pedido: null }),
      cerrar: (tipo) => actualizar({ [tipo]: null }),
      lista,
      fijarLista,
    }),
    [abiertos, actualizar, lista, fijarLista],
  );

  return (
    <Contexto.Provider value={valor}>
      <Suspense fallback={null}>
        <Sincronizar fijar={fijar} />
      </Suspense>
      {children}
    </Contexto.Provider>
  );
}

export function usePaneles() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("usePaneles debe usarse dentro de ProveedorPaneles");
  return valor;
}
