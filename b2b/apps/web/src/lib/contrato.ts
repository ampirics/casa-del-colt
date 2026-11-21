// Formas de paquetes/contrato/openapi.yaml. Si el contrato cambia, se cambia aquí.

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

export interface Categoria {
  id: string;
  nombre: string;
  icono: string;
}

export interface Vehiculos {
  nivel: "marca" | "modelo" | "anio" | "motor";
  opciones: string[];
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

export interface Busqueda {
  total: number;
  pagina: number;
  piezas: PiezaResumen[];
}

export interface FiltrosBusqueda {
  q?: string;
  vehiculo?: string;
  categoria?: string;
  marca?: string;
  existencia?: Existencia;
  pagina?: number;
}

export interface LineaCarrito {
  pieza: PiezaResumen;
  cantidad: number;
  subtotal: number;
  por_confirmar: boolean;
}

export interface Carrito {
  lineas: LineaCarrito[];
  subtotal: number;
  itbis: number;
  total: number;
  pasa_del_disponible_por: number;
}

export interface LineaRapida {
  codigo: string;
  cantidad: number;
}

export interface ResultadoRapido {
  codigo: string;
  cantidad: number;
  resultado: "encontrado" | "sin_existencia" | "no_existe";
  pieza?: PiezaResumen | null;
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

export type EstadoFactura = "pendiente" | "vencida" | "pagada";

export interface Factura {
  numero: string;
  tipo: "factura" | "nota_credito";
  fecha: string;
  vence: string;
  monto: number;
  saldo: number;
  estado: EstadoFactura;
  pdf: string | null;
}

export type MetodoPago = "tarjeta" | "transferencia";

export interface Pago {
  id: string;
  metodo: MetodoPago;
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

export interface NuevaDevolucion {
  factura: string;
  codigo: string;
  cantidad: number;
  motivo: string;
  foto_url: string | null;
}

export interface PreguntaAsistente {
  id: string;
  texto: string;
}

export interface RespuestaAsistente {
  texto: string;
  piezas: PiezaResumen[];
  accion: string | null;
}
