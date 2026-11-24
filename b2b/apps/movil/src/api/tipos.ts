export type Existencia = "disponible" | "pocas" | "sin";
export type EstadoPedido =
  | "recibido"
  | "en_espera_de_credito"
  | "aprobado"
  | "en_preparacion"
  | "despachado"
  | "entregado"
  | "rechazado";
export type Canal = "app" | "web" | "whatsapp";
export type Rol = "tienda-dueno" | "tienda-comprador" | "lcdc-vendedor";
export type Categoria =
  | "amortiguador"
  | "frenos"
  | "filtro"
  | "bujia"
  | "bateria"
  | "correa"
  | "suspension"
  | "motor"
  | "electrico"
  | "aceite"
  | "carroceria"
  | "enfriamiento";

export interface Vehiculo {
  marca: string;
  modelo: string;
  motor: string;
}

export interface PiezaResumen {
  codigo: string;
  nombre: string;
  marca: string;
  referencia: string;
  precio: number;
  existencia: Existencia;
  cantidadTotal: number;
  categoria: Categoria;
  foto: string | null;
  alternativas: number;
}

export interface PiezaDetalle extends PiezaResumen {
  fotos: string[];
  almacenes: { almacen: string; cantidad: number }[];
  alternativasDetalle: PiezaResumen[];
  compatibilidad: string[];
  vehiculo: Vehiculo | null;
  seCompraCon: PiezaResumen[];
}

export interface LineaCarrito {
  pieza: PiezaResumen;
  cantidad: number;
  subtotal: number;
  porConfirmar: boolean;
}

export interface Carrito {
  lineas: LineaCarrito[];
  unidades: number;
  subtotal: number;
  itbis: number;
  total: number;
  pasaDelDisponiblePor: number;
  descuentoPct?: number;
  descuento?: number;
  pasaTopeDescuento?: boolean;
}

export interface Pedido {
  id: string;
  tienda: string;
  canal: Canal;
  estado: EstadoPedido;
  recibido: string;
  fueraDeHorario: boolean;
  almacen: string;
  lineas: LineaCarrito[];
  subtotal: number;
  itbis: number;
  total: number;
  ordenSap: string | null;
  enCola: boolean;
  factura: string | null;
  historial: { estado: EstadoPedido; fecha: string }[];
  descuentoPct?: number;
  descuento?: number;
  descuentoPorAprobar?: boolean;
  tomadoPor?: string | null;
}

export interface Credito {
  limite: number;
  usado: number;
  disponible: number;
  plazoDias: number;
  bloqueada: boolean;
  facturasVencidas: number;
  vencido?: number;
}

export interface Factura {
  numero: string;
  tipo: "factura" | "nota_credito";
  fecha: string;
  vence: string;
  monto: number;
  saldo: number;
  estado: "pendiente" | "vencida" | "pagada";
  pedido: string | null;
}

export interface Pago {
  id: string;
  metodo: "tarjeta" | "transferencia";
  monto: number;
  estado: "iniciado" | "aprobado" | "rechazado" | "por_validar";
  facturas: string[];
  fecha: string;
  motivo: string | null;
}

export interface Devolucion {
  id: string;
  factura: string;
  codigo: string;
  nombre: string;
  cantidad: number;
  motivo: string;
  estado: "recibida" | "en_revision" | "nota_emitida" | "rechazada";
  notaCredito: string | null;
  fecha: string;
}

export interface Notificacion {
  id: string;
  tipo: "factura" | "despacho" | "nota_credito" | "credito" | "pago";
  titulo: string;
  texto: string;
  fecha: string;
  leida: boolean;
  destino: string | null;
}

export interface Tienda {
  id: string;
  nombre: string;
  razonSocial: string;
  rnc: string;
  ciudad: string;
  direccion: string;
  cliente: string;
  vendedor: { nombre: string; telefono: string };
  estadoCuenta: "activa" | "pendiente";
  telefono?: string;
  contacto?: string;
}

export interface Usuario {
  usuario: string;
  nombre: string;
  rol: Rol;
}

export interface Vendedor {
  codigo: string;
  nombre: string;
  ruta: string;
  comisionPct: number;
  topeDescuento: number;
}

export interface Sesion {
  token: string;
  usuario: Usuario;
  tienda: Tienda;
  vendedor?: Vendedor;
}

export interface UsuarioTienda {
  usuario: string;
  nombre: string;
  rol: Rol;
}

export interface FichaCliente {
  cliente: ClienteCartera;
  tienda: Tienda;
  credito: Credito;
  usuarios: UsuarioTienda[];
  vencidas: Factura[];
  pedidos: Pedido[];
  frecuentes: Frecuente[];
  nota: string;
}

export interface ClienteCartera {
  id: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  cliente: string;
  estado: "activa" | "bloqueada" | "pendiente";
  limite: number;
  disponible: number;
  vencido: number;
  ultimoPedido: { id: string; fecha: string; total: number } | null;
  pideSinVendedor: boolean;
  visitaHoy: string | null;
  enCarrito: number;
}

export interface ResumenVendedor {
  ventasMes: number;
  meta: number;
  comisionMes: number;
  pedidosHoy: Pedido[];
  visitasHechas: number;
  visitasTotal: number;
  demanda: DemandaNoAtendida[];
}

export interface DemandaNoAtendida {
  id: string;
  tienda: string;
  texto: string;
  cantidad: number;
  fecha: string;
}

export interface Frecuente {
  pieza: PiezaResumen;
  cada: string;
  cantidad: number;
}

export interface PreguntaAsistente {
  id: string;
  texto: string;
}

export interface RespuestaAsistente {
  texto: string;
  piezas: { pieza: PiezaResumen; cantidad: number }[];
  filas: { etiqueta: string; valor: string }[];
  accion: { tipo: "agregar_todo" | "ir"; etiqueta: string; destino?: string } | null;
}

export interface LineaRapida {
  linea: number;
  codigo: string;
  cantidad: number;
  resultado: "encontrado" | "sin_existencia" | "no_existe";
  pieza: PiezaResumen | null;
  sugerencia: string | null;
}

export interface FiltrosCatalogo {
  q?: string;
  vehiculo?: Partial<Vehiculo>;
  categoria?: Categoria;
  marca?: string;
  soloDisponibles?: boolean;
}

export interface OpcionesVehiculo {
  marcas: string[];
  modelos: string[];
  motores: string[];
}

export interface Api {
  entrar(usuario: string, clave: string): Promise<Sesion>;
  buscarTiendaPorRnc(rnc: string): Promise<{ razonSocial: string; rnc: string; direccion: string; cliente: string; vendedor: string } | null>;
  solicitarRegistro(datos: { rnc: string; nombre: string; telefono: string }): Promise<{ solicitud: string; recibida: string }>;
  opcionesVehiculo(v: Partial<Vehiculo>): Promise<OpcionesVehiculo>;
  buscarPiezas(f: FiltrosCatalogo): Promise<{ total: number; piezas: PiezaResumen[]; marcas: string[] }>;
  pieza(codigo: string): Promise<PiezaDetalle>;
  frecuentes(): Promise<Frecuente[]>;
  comprarDeNuevo(): Promise<PiezaResumen[]>;
  carrito(): Promise<Carrito>;
  ponerEnCarrito(codigo: string, cantidad: number): Promise<Carrito>;
  quitarDelCarrito(codigo: string): Promise<Carrito>;
  validarRapido(texto: string): Promise<LineaRapida[]>;
  enviarPedido(): Promise<Pedido>;
  pedidos(): Promise<Pedido[]>;
  pedido(id: string): Promise<Pedido>;
  repetirPedido(id: string): Promise<Carrito>;
  credito(): Promise<Credito>;
  facturas(): Promise<Factura[]>;
  pagar(datos: { metodo: "tarjeta" | "transferencia"; facturas: string[]; monto: number; comprobante?: string | null; tarjeta?: string }): Promise<Pago>;
  pago(id: string): Promise<Pago>;
  devoluciones(): Promise<Devolucion[]>;
  solicitarDevolucion(datos: { factura: string; codigo: string; cantidad: number; motivo: string; foto?: string | null }): Promise<Devolucion>;
  notificaciones(): Promise<Notificacion[]>;
  marcarLeidas(): Promise<void>;
  preguntasAsistente(): Promise<PreguntaAsistente[]>;
  responderAsistente(id: string): Promise<RespuestaAsistente>;
  preguntarAsistente(texto: string): Promise<RespuestaAsistente>;
  cartera(): Promise<ClienteCartera[]>;
  atender(tiendaId: string): Promise<Sesion>;
  resumenVendedor(): Promise<ResumenVendedor>;
  registrarVisita(tiendaId: string): Promise<ClienteCartera[]>;
  ponerDescuento(pct: number): Promise<Carrito>;
  fichaCliente(tiendaId: string): Promise<FichaCliente>;
  editarCliente(tiendaId: string, datos: { telefono: string; contacto: string; nota: string }): Promise<FichaCliente>;
  registrarCliente(datos: { rnc: string; nombre: string; ciudad: string; direccion: string; contacto: string; telefono: string }): Promise<ClienteCartera>;
  registrarDemanda(datos: { tiendaId: string; texto: string; cantidad: number }): Promise<DemandaNoAtendida[]>;
  usuariosTienda(): Promise<UsuarioTienda[]>;
  agregarUsuario(datos: { nombre: string; usuario: string; rol: "tienda-dueno" | "tienda-comprador" }): Promise<UsuarioTienda[]>;
  quitarUsuario(usuario: string): Promise<UsuarioTienda[]>;
}
