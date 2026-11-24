import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { api, demo, ErrorApi, type Carrito, type RespuestaAsistente, type Sesion, type Vehiculo } from "@/api";

const CLAVE = "lcdc.sesion";

interface EstadoSesion {
  sesion: Sesion | null;
  lista: boolean;
  cargar(): Promise<void>;
  entrar(usuario: string, clave: string): Promise<void>;
  atender(tiendaId: string): Promise<void>;
  salir(): Promise<void>;
}

export const useSesion = create<EstadoSesion>((set) => ({
  sesion: null,
  lista: false,
  async cargar() {
    try {
      const txt = await AsyncStorage.getItem(CLAVE);
      if (txt) {
        const s = JSON.parse(txt) as Sesion;
        demo.restaurar(s.usuario, s.tienda.id);
        set({ sesion: s });
      }
    } catch {
      await AsyncStorage.removeItem(CLAVE).catch(() => {});
    }
    set({ lista: true });
  },
  async entrar(usuario, clave) {
    const s = await api.entrar(usuario, clave);
    await AsyncStorage.setItem(CLAVE, JSON.stringify(s)).catch(() => {});
    set({ sesion: s });
    await useCarrito.getState().recargar();
  },
  async atender(tiendaId) {
    const s = await api.atender(tiendaId);
    await AsyncStorage.setItem(CLAVE, JSON.stringify(s)).catch(() => {});
    useVehiculo.setState({ vehiculo: null });
    useAsistente.getState().limpiar();
    set({ sesion: s });
    await useCarrito.getState().recargar();
  },
  async salir() {
    await AsyncStorage.removeItem(CLAVE).catch(() => {});
    useCarrito.setState({ carrito: null });
    useVehiculo.setState({ vehiculo: null });
    useAsistente.getState().limpiar();
    useAsistente.setState({ abierto: false });
    set({ sesion: null });
  },
}));

interface EstadoCarrito {
  carrito: Carrito | null;
  recargar(): Promise<void>;
  poner(codigo: string, cantidad: number): Promise<void>;
  quitar(codigo: string): Promise<void>;
  descontar(pct: number): Promise<void>;
  cantidadDe(codigo: string): number;
}

export const useCarrito = create<EstadoCarrito>((set, get) => ({
  carrito: null,
  async recargar() {
    try {
      set({ carrito: await api.carrito() });
    } catch {
      return;
    }
  },
  async poner(codigo, cantidad) {
    set({ carrito: await api.ponerEnCarrito(codigo, cantidad) });
  },
  async quitar(codigo) {
    set({ carrito: await api.quitarDelCarrito(codigo) });
  },
  async descontar(pct) {
    set({ carrito: await api.ponerDescuento(pct) });
  },
  cantidadDe(codigo) {
    return get().carrito?.lineas.find((l) => l.pieza.codigo === codigo)?.cantidad ?? 0;
  },
}));

export const useVehiculo = create<{ vehiculo: Vehiculo | null; elegir(v: Vehiculo | null): void }>((set) => ({
  vehiculo: null,
  elegir: (vehiculo) => set({ vehiculo }),
}));

interface EstadoAviso {
  aviso: { texto: string; accion?: { etiqueta: string; alTocar: () => void }; tono: "normal" | "error" } | null;
  mostrar(texto: string, accion?: { etiqueta: string; alTocar: () => void }): void;
  error(e: unknown): void;
  cerrar(): void;
}

let temporizador: ReturnType<typeof setTimeout> | null = null;
export const useAviso = create<EstadoAviso>((set) => ({
  aviso: null,
  mostrar(texto, accion) {
    if (temporizador) clearTimeout(temporizador);
    set({ aviso: { texto, accion, tono: "normal" } });
    temporizador = setTimeout(() => set({ aviso: null }), 3200);
  },
  error(e) {
    if (temporizador) clearTimeout(temporizador);
    const texto = e instanceof ErrorApi ? (e.codigo === "sin_conexion" ? "Sin conexión. Inténtalo de nuevo cuando vuelva la señal." : e.message) : "Algo salió mal. Inténtalo de nuevo.";
    set({ aviso: { texto, tono: "error" } });
    temporizador = setTimeout(() => set({ aviso: null }), 4200);
  },
  cerrar: () => set({ aviso: null }),
}));

export interface MensajeAsistente {
  id: number;
  de: "yo" | "asistente";
  texto: string;
  respuesta: RespuestaAsistente | null;
  pendiente: boolean;
  nuevo: boolean;
}

interface EstadoAsistente {
  abierto: boolean;
  mensajes: MensajeAsistente[];
  ocupado: boolean;
  abrir(): void;
  cerrar(): void;
  limpiar(): void;
  visto(id: number): void;
  enviar(texto: string): Promise<void>;
}

let serie = 0;
export const useAsistente = create<EstadoAsistente>((set, get) => ({
  abierto: false,
  mensajes: [],
  ocupado: false,
  abrir: () => set({ abierto: true }),
  cerrar: () => set({ abierto: false }),
  limpiar: () => set({ mensajes: [], ocupado: false }),
  visto: (id) => set((s) => ({ mensajes: s.mensajes.map((m) => (m.id === id ? { ...m, nuevo: false } : m)) })),
  async enviar(texto) {
    const limpio = texto.trim();
    if (!limpio || get().ocupado) return;
    const id = ++serie;
    const mio: MensajeAsistente = { id: ++serie, de: "yo", texto: limpio, respuesta: null, pendiente: false, nuevo: true };
    set((s) => ({ ocupado: true, mensajes: [...s.mensajes, mio, { id, de: "asistente", texto: "", respuesta: null, pendiente: true, nuevo: true }] }));
    const poner = (c: Partial<MensajeAsistente>) => set((s) => ({ ocupado: false, mensajes: s.mensajes.map((m) => (m.id === id ? { ...m, ...c, pendiente: false } : m)) }));
    try {
      const [r] = await Promise.all([api.preguntarAsistente(limpio), new Promise((ok) => setTimeout(ok, 900))]);
      poner({ texto: r.texto, respuesta: r });
    } catch (x) {
      poner({ texto: x instanceof ErrorApi && x.codigo === "sin_conexion" ? "Estoy sin conexión. Inténtalo de nuevo cuando vuelva la señal." : "No pude responder ahora. Inténtalo de nuevo." });
    }
  },
}));

export const useModoDemo = create<{ sinConexion: boolean; poner(v: boolean): void }>((set) => ({
  sinConexion: false,
  poner(v) {
    demo.ponerSinConexion(v);
    set({ sinConexion: v });
  },
}));

export const usePrecios = create<{ ocultos: boolean; ocultar(v: boolean): void }>((set) => ({
  ocultos: false,
  ocultar: (ocultos) => set({ ocultos }),
}));

export function usePermisos() {
  const sesion = useSesion((s) => s.sesion);
  const activa = sesion?.tienda.estadoCuenta === "activa";
  const dueno = sesion?.usuario.rol === "tienda-dueno";
  const vendedor = sesion?.vendedor ?? null;
  const ocultos = usePrecios((x) => x.ocultos);
  return { verPrecios: (!!activa || !!vendedor) && !ocultos, preciosOcultos: ocultos, puedePedir: !!activa, puedePagar: !!activa && !!dueno, esDueno: !!dueno, esVendedor: !!vendedor, vendedor };
}
