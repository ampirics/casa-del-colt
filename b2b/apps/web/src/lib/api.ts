import type {
  Busqueda,
  Carrito,
  Categoria,
  Credito,
  Devolucion,
  EstadoFactura,
  EstadoPedido,
  Factura,
  FiltrosBusqueda,
  LineaRapida,
  MetodoPago,
  NuevaDevolucion,
  Pago,
  Pedido,
  PiezaDetalle,
  PreguntaAsistente,
  RespuestaAsistente,
  ResultadoRapido,
  Sesion,
  Vehiculos,
} from "./contrato";

export const FUENTE = process.env.NEXT_PUBLIC_FUENTE === "local" ? "local" : "api";
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";

export class ErrorApi extends Error {
  constructor(
    public status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/** Lo que el portal le pide a la API. Misma forma con la API (4100) o con la fuente local. */
export interface Fuente {
  entrar(usuario: string, clave: string): Promise<Sesion>;
  categorias(): Promise<Categoria[]>;
  vehiculos(marca?: string, modelo?: string, anio?: string): Promise<Vehiculos>;
  piezas(filtros: FiltrosBusqueda): Promise<Busqueda>;
  pieza(codigo: string): Promise<PiezaDetalle>;
  carrito(): Promise<Carrito>;
  ponerLinea(codigo: string, cantidad: number): Promise<Carrito>;
  quitarLinea(codigo: string): Promise<Carrito>;
  validarRapido(lineas: LineaRapida[]): Promise<ResultadoRapido[]>;
  pedidos(estado?: EstadoPedido): Promise<Pedido[]>;
  enviarPedido(nota: string): Promise<Pedido>;
  pedido(id: string): Promise<Pedido>;
  credito(): Promise<Credito>;
  facturas(estado?: EstadoFactura): Promise<Factura[]>;
  pagar(metodo: MetodoPago, monto: number, facturas: string[], comprobante_url: string | null): Promise<Pago>;
  pago(id: string): Promise<Pago>;
  devoluciones(): Promise<Devolucion[]>;
  pedirDevolucion(datos: NuevaDevolucion): Promise<Devolucion>;
  preguntas(): Promise<PreguntaAsistente[]>;
  responder(id: string): Promise<RespuestaAsistente>;
}

const CLAVE_TOKEN = "lcdc-web-token";

export function leerToken() {
  try {
    return localStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

export function guardarToken(token: string | null) {
  try {
    if (token) localStorage.setItem(CLAVE_TOKEN, token);
    else localStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // Sin almacenamiento la sesión dura lo que dure la pestaña.
  }
}

const MENSAJES: Record<number, string> = {
  401: "Tu sesión terminó. Entra de nuevo.",
  403: "Tu usuario no tiene acceso a esto.",
  404: "No encontramos lo que buscas.",
  409: "El pedido pasa de tu crédito disponible y la regla de la tienda no lo deja pasar.",
  423: "Tu cuenta está bloqueada por facturas de más de 60 días. Paga para desbloquearla.",
};

async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const token = leerToken();
  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opciones?.headers,
      },
    });
  } catch {
    throw new ErrorApi(0, `No hay conexión con la API en ${API_URL}.`);
  }
  if (!respuesta.ok) {
    let detalle: string | undefined;
    try {
      const cuerpo = await respuesta.json();
      if (typeof cuerpo?.detail === "string") detalle = cuerpo.detail;
    } catch {
      // Sin cuerpo: se usa el mensaje por código.
    }
    throw new ErrorApi(respuesta.status, detalle ?? MENSAJES[respuesta.status] ?? `La API respondió ${respuesta.status}.`);
  }
  return respuesta.json() as Promise<T>;
}

function consulta(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}

const cuerpo = (datos: unknown) => JSON.stringify(datos);
const c = encodeURIComponent;

export const fuenteApi: Fuente = {
  entrar: (usuario, clave) => pedir("/v1/sesion", { method: "POST", body: cuerpo({ usuario, clave }) }),
  categorias: () => pedir("/v1/catalogo/categorias"),
  vehiculos: (marca, modelo, anio) => pedir(`/v1/catalogo/vehiculos${consulta({ marca, modelo, anio })}`),
  piezas: (f) => pedir(`/v1/catalogo/piezas${consulta({ ...f })}`),
  pieza: (codigo) => pedir(`/v1/catalogo/piezas/${c(codigo)}`),
  carrito: () => pedir("/v1/carrito"),
  ponerLinea: (codigo, cantidad) => pedir(`/v1/carrito/lineas/${c(codigo)}`, { method: "PUT", body: cuerpo({ cantidad }) }),
  quitarLinea: (codigo) => pedir(`/v1/carrito/lineas/${c(codigo)}`, { method: "DELETE" }),
  validarRapido: (lineas) => pedir("/v1/pedidos/rapido/validar", { method: "POST", body: cuerpo({ lineas }) }),
  pedidos: (estado) => pedir(`/v1/pedidos${consulta({ estado })}`),
  enviarPedido: (nota) => pedir("/v1/pedidos", { method: "POST", body: cuerpo({ canal: "web", nota }) }),
  pedido: (id) => pedir(`/v1/pedidos/${c(id)}`),
  credito: () => pedir("/v1/cuenta/credito"),
  facturas: (estado) => pedir(`/v1/cuenta/facturas${consulta({ estado })}`),
  pagar: (metodo, monto, facturas, comprobante_url) =>
    pedir("/v1/pagos", { method: "POST", body: cuerpo({ metodo, monto, facturas, comprobante_url }) }),
  pago: (id) => pedir(`/v1/pagos/${c(id)}`),
  devoluciones: () => pedir("/v1/devoluciones"),
  pedirDevolucion: (datos) => pedir("/v1/devoluciones", { method: "POST", body: cuerpo(datos) }),
  preguntas: () => pedir("/v1/asistente/preguntas"),
  responder: (id) => pedir(`/v1/asistente/preguntas/${c(id)}`, { method: "POST" }),
};
