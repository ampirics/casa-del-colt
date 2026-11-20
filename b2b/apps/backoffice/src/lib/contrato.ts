export type Canal = "app" | "web" | "whatsapp";

export type EstadoPedido =
  | "recibido"
  | "en_espera_de_credito"
  | "aprobado"
  | "en_preparacion"
  | "despachado"
  | "entregado"
  | "rechazado";

export type Existencia = "disponible" | "pocas" | "sin";

export type Rol =
  | "tienda-dueno"
  | "tienda-comprador"
  | "lcdc-ventas"
  | "lcdc-credito"
  | "lcdc-almacen"
  | "lcdc-gerencia"
  | "ampirics-admin";

export interface Sesion {
  token: string;
  usuario: string;
  rol: Rol;
  tienda: { id: string; nombre: string } | null;
}

export interface PiezaResumen {
  codigo: string;
  nombre: string;
  marca: string;
  referencia: string;
  precio: number;
  existencia: Existencia;
  foto: string | null;
}

export interface PiezaDetalle extends PiezaResumen {
  fotos: string[];
  almacenes: { almacen: string; cantidad: number }[];
  alternativas: PiezaResumen[];
  compatibilidad: string[];
  se_compra_con: PiezaResumen[];
}

export interface LineaCarrito {
  pieza: PiezaResumen;
  cantidad: number;
  subtotal: number;
  por_confirmar: boolean;
}

export interface Pedido {
  id: string;
  tienda: string;
  canal: Canal;
  estado: EstadoPedido;
  recibido: string;
  fuera_de_horario: boolean;
  almacen: string;
  lineas: LineaCarrito[];
  total: number;
  orden_sap: string | null;
  en_cola: boolean;
  factura: string | null;
  historial: { estado: EstadoPedido; fecha: string }[];
}

export interface Credito {
  limite: number;
  usado: number;
  disponible: number;
  plazo_dias: number;
  bloqueada: boolean;
  facturas_vencidas: number;
}

export interface Factura {
  numero: string;
  tipo: "factura" | "nota_credito";
  fecha: string;
  vence: string;
  monto: number;
  saldo: number;
  estado: "pendiente" | "vencida" | "pagada";
  pdf: string | null;
}

export interface Pago {
  id: string;
  metodo: "tarjeta" | "transferencia";
  monto: number;
  estado: "iniciado" | "aprobado" | "rechazado" | "por_validar";
  pagina_de_pago: string | null;
  facturas: string[];
}

export interface Devolucion {
  id: string;
  factura: string;
  codigo: string;
  cantidad: number;
  motivo: string;
  estado: "recibida" | "en_revision" | "nota_emitida" | "rechazada";
  nota_credito: string | null;
}

export interface Regla {
  clave: string;
  nombre: string;
  descripcion: string;
  opciones: string[];
  valor: string;
  dias: number | null;
}

export interface Dashboard {
  ventas_hoy: number;
  fuera_de_horario: number;
  en_espera_de_credito: number;
  devoluciones_abiertas: number;
  tiendas_activas: number;
  por_canal: Record<Canal, number>;
  ventas_por_hora: { hora: number; monto: number }[];
}

export interface DemandaNoAtendida {
  descripcion: string;
  veces: number;
  tiendas: number;
  en_catalogo: boolean;
}
