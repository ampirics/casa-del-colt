import type {
  Canal,
  DemandaNoAtendida,
  Devolucion,
  Factura,
  Pago,
  Pedido,
  Regla,
  Rol,
} from "./contrato";

export type TiendaId = string;

export type MotivoEspera = "sobre_limite" | "todo_el_stock" | "pago_previo";

export interface PedidoBO extends Pedido {
  tienda_id: TiendaId;
  motivo_espera: MotivoEspera | null;
  borrador_sap: string | null;
  intentos_sap: number;
  error_sap: string | null;
  nota_interna: string | null;
  motivo_rechazo: string | null;
  tomado_por: string | null;
  descuento_pct: number | null;
  descuento_estado: EstadoDescuento | null;
}

export type EstadoDescuento = "dentro" | "por_aprobar" | "aprobado" | "rechazado";

export interface PosicionVendedor {
  lat: number;
  lon: number;
  hora: string;
  visita: string;
  cliente_id: TiendaId | null;
}

export interface Vendedor {
  codigo: string;
  nombre: string;
  ruta: string;
  telefono: string;
  comision_pct: number;
  meta_mes: number;
  tope_descuento_pct: number;
  ventas_fuera: number;
  visitas_previstas: number;
  visitas_hechas: number;
  posicion: PosicionVendedor | null;
  activo: boolean;
}

export type DatosVendedor = Pick<Vendedor, "nombre" | "telefono" | "ruta" | "comision_pct" | "meta_mes" | "tope_descuento_pct">;

export interface UsuarioTienda {
  nombre: string;
  rol: "Dueño" | "Compradora" | "Comprador";
  telefono: string;
  correo: string;
}

export type TipoCliente = "Mayorista A" | "Mayorista B" | "Taller";

export type TipoPago = "credito" | "contado";

export type PreciosCliente = "regla" | "ver" | "ocultar";

export interface Cliente {
  id: TiendaId;
  codigo: string;
  nombre: string;
  razon_social: string;
  rnc: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  correo: string;
  contacto: string;
  tipo: TipoCliente;
  lista: string;
  vendedor: string;
  ruta_vendedor: string;
  pago: TipoPago;
  precios: PreciosCliente;
  limite: number;
  usado: number;
  plazo_dias: number;
  bloqueada: boolean;
  piloto: boolean;
  lista_blanca: boolean;
  bloqueo_automatico: boolean;
  pide_sin_vendedor: boolean;
  estado: "activo" | "bloqueado" | "pendiente";
  usuarios: UsuarioTienda[];
  facturas: Factura[];
  ultimo_pedido: string | null;
  promedio_mes: number;
}

export interface Solicitud {
  id: string;
  tipo: "tienda_nueva" | "usuario_nuevo";
  nombre: string;
  razon_social: string;
  rnc: string;
  rnc_estado: "activo" | "no_encontrado";
  contacto: string;
  telefono: string;
  direccion: string;
  canal: Canal;
  verificado_por: string;
  recibido: string;
  cliente_id: TiendaId | null;
  estado: "pendiente" | "aprobada" | "rechazada";
  sugerido: { tipo: TipoCliente; lista: string; vendedor: string; limite: number };
}

export interface DevolucionBO extends Omit<Devolucion, "estado"> {
  estado: Devolucion["estado"] | "cambio_enviado";
  fotos_pedidas: boolean;
  motivo_rechazo: string | null;
  tienda_id: TiendaId;
  recibida: string;
  fecha_factura: string;
  nombre_pieza: string;
  precio: number;
  cantidad_facturada: number;
  comentario: string;
  foto: string | null;
}

export interface PagoBO extends Pago {
  tienda_id: TiendaId;
  banco: string;
  forma: "Transferencia" | "Depósito";
  referencia: string;
  enviado_por: string;
  canal: Canal;
  recibido: string;
  cuenta_origen: string;
  aplicar: { factura: string; dias: number; saldo: number; aplicar: number }[];
  pedido: string | null;
  motivo_rechazo: string | null;
}

export interface ReglaBO extends Regla {
  por_defecto: string;
  grupo: "venta" | "pagos" | "canales" | "piloto";
  etiquetas: Record<string, string>;
  ayudas?: Record<string, string>;
  numero?: { etiqueta: string; unidad: string; minimo: number; maximo: number; por_defecto: number };
}

export interface Relacion {
  codigo: string;
  juntos: number;
  de: number;
  pct: number;
}

export interface Relacionados {
  umbral: number;
  calculado: string;
  pedidos: number;
  total: number;
  piezas: number;
  por_pieza: Record<string, Relacion[]>;
}

export interface UsuarioBO {
  id: string;
  nombre: string;
  correo: string;
  detalle: string | null;
  rol: Rol;
  ultimo_acceso: string | null;
  dos_pasos: boolean;
  estado: "activo" | "invitado" | "inactivo";
}

export interface EventoSAP {
  id: string;
  fecha: string;
  pedido: string;
  operacion: string;
  documento: string | null;
  intentos: number;
  maximo: number;
  resultado: "ok" | "en_cola" | "error";
  detalle: string;
}

export interface LineaRegistro {
  id: string;
  fecha: string;
  nivel: "INFO" | "WARN" | "ERROR";
  texto: string;
}

export interface DemandaBO extends DemandaNoAtendida {
  id: string;
  motivo: "no_vendemos" | "sin_existencia" | "no_en_catalogo";
  marca: string | null;
  codigo: string | null;
  tiendas_nombres: string[];
  ultima: string;
  antes: number;
  unidades: number;
  propuesta: { fecha: string; usuario: string } | null;
}

export interface Cuenta {
  usuario: string;
  nombre: string;
  rol: Rol;
  titulo: string;
}

export type EstadoSAP = "en_linea" | "lento" | "caido";

export interface ConfigTransferencias {
  banco: string;
  tipo: string;
  numero: string;
  titular: string;
}
