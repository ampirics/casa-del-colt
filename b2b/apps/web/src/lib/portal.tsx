"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ErrorApi, FUENTE, fuenteApi, guardarToken, type Fuente } from "./api";
import type { Carrito, Credito, Sesion } from "./contrato";
import { fuenteLocal } from "@/datos/local";

export const fuente: Fuente = FUENTE === "local" ? fuenteLocal : fuenteApi;

const CLAVE_SESION = "lcdc-web-sesion";

export interface Aviso {
  id: number;
  tono: "exito" | "error" | "info";
  titulo: string;
  texto?: string;
}

interface Portal {
  sesion: Sesion | null;
  lista: boolean;
  esDueno: boolean;
  carrito: Carrito | null;
  credito: Credito | null;
  entrar(usuario: string, clave: string): Promise<void>;
  salir(): void;
  setCarrito(c: Carrito): void;
  recargarCarrito(): Promise<void>;
  recargarCredito(): Promise<void>;
  agregar(codigo: string, cantidad: number, nombre?: string): Promise<Carrito | null>;
  avisos: Aviso[];
  avisar(a: Omit<Aviso, "id">): void;
  cerrarAviso(id: number): void;
  asistenteAbierto: boolean;
  setAsistenteAbierto(v: boolean): void;
}

const Contexto = createContext<Portal | null>(null);

function leerSesion(): Sesion | null {
  try {
    const texto = localStorage.getItem(CLAVE_SESION);
    return texto ? (JSON.parse(texto) as Sesion) : null;
  } catch {
    return null;
  }
}

export function ProveedorPortal({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [lista, setLista] = useState(false);
  const [carrito, setCarrito] = useState<Carrito | null>(null);
  const [credito, setCredito] = useState<Credito | null>(null);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [asistenteAbierto, setAsistenteAbierto] = useState(false);
  const siguienteAviso = useRef(1);

  useEffect(() => {
    setSesion(leerSesion());
    setLista(true);
  }, []);

  const esDueno = sesion?.rol === "tienda-dueno";

  const salir = useCallback(() => {
    guardarToken(null);
    try {
      localStorage.removeItem(CLAVE_SESION);
    } catch {
      // Nada que borrar.
    }
    setSesion(null);
    setCarrito(null);
    setCredito(null);
    router.replace("/entrar");
  }, [router]);

  const conSesion = useCallback(
    async <T,>(accion: () => Promise<T>): Promise<T | null> => {
      try {
        return await accion();
      } catch (e) {
        if (e instanceof ErrorApi && e.status === 401) salir();
        return null;
      }
    },
    [salir],
  );

  const recargarCarrito = useCallback(async () => {
    const c = await conSesion(() => fuente.carrito());
    if (c) setCarrito(c);
  }, [conSesion]);

  const recargarCredito = useCallback(async () => {
    if (!esDueno) return;
    const c = await conSesion(() => fuente.credito());
    if (c) setCredito(c);
  }, [conSesion, esDueno]);

  useEffect(() => {
    if (!sesion) return;
    void recargarCarrito();
    void recargarCredito();
  }, [sesion, recargarCarrito, recargarCredito]);

  const avisar = useCallback((a: Omit<Aviso, "id">) => {
    const id = siguienteAviso.current++;
    setAvisos((xs) => [...xs.slice(-2), { ...a, id }]);
    setTimeout(() => setAvisos((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);

  const cerrarAviso = useCallback((id: number) => setAvisos((xs) => xs.filter((x) => x.id !== id)), []);

  const entrar = useCallback(async (usuario: string, clave: string) => {
    const s = await fuente.entrar(usuario.trim().toLowerCase(), clave);
    if (!s.tienda || !s.rol.startsWith("tienda-")) {
      throw new ErrorApi(403, "Este portal es para las tiendas. El personal del Colt entra al backoffice.");
    }
    guardarToken(s.token);
    try {
      localStorage.setItem(CLAVE_SESION, JSON.stringify(s));
    } catch {
      // La sesión queda solo en memoria.
    }
    setSesion(s);
  }, []);

  const agregar = useCallback(
    async (codigo: string, cantidad: number, nombre?: string) => {
      try {
        const c = await fuente.ponerLinea(codigo, cantidad);
        setCarrito(c);
        avisar({ tono: "exito", titulo: "Agregado al carrito", texto: nombre ? `${cantidad} × ${nombre}` : undefined });
        return c;
      } catch (e) {
        if (e instanceof ErrorApi && e.status === 401) salir();
        avisar({ tono: "error", titulo: "No se pudo agregar", texto: e instanceof Error ? e.message : undefined });
        return null;
      }
    },
    [avisar, salir],
  );

  const valor = useMemo<Portal>(
    () => ({
      sesion,
      lista,
      esDueno,
      carrito,
      credito,
      entrar,
      salir,
      setCarrito,
      recargarCarrito,
      recargarCredito,
      agregar,
      avisos,
      avisar,
      cerrarAviso,
      asistenteAbierto,
      setAsistenteAbierto,
    }),
    [sesion, lista, esDueno, carrito, credito, entrar, salir, recargarCarrito, recargarCredito, agregar, avisos, avisar, cerrarAviso, asistenteAbierto],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePortal() {
  const p = useContext(Contexto);
  if (!p) throw new Error("usePortal fuera de ProveedorPortal");
  return p;
}

/** Carga datos de la fuente con estados cargando, error y reintento. */
export function useDatos<T>(cargar: () => Promise<T>, deps: unknown[]) {
  const { salir } = usePortal();
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    setError(null);
    cargar()
      .then((d) => vivo && setDatos(d))
      .catch((e: unknown) => {
        if (!vivo) return;
        if (e instanceof ErrorApi && e.status === 401) salir();
        setError(e instanceof Error ? e.message : "Algo salió mal.");
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, vuelta]);

  return { datos, setDatos, error, cargando, reintentar: () => setVuelta((v) => v + 1) };
}
