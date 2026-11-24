import bruto from "@/datos/catalogo.json";
import { intencion } from "./intencion";
import { ITBIS } from "@/tema/negocio";
import { fueraDeHorario } from "@/tema/formato";
import type {
  Api,
  Carrito,
  Categoria,
  ClienteCartera,
  DemandaNoAtendida,
  FichaCliente,
  Credito,
  Devolucion,
  Existencia,
  Factura,
  FiltrosCatalogo,
  Frecuente,
  LineaCarrito,
  LineaRapida,
  Notificacion,
  Pago,
  Pedido,
  PiezaDetalle,
  PiezaResumen,
  RespuestaAsistente,
  Sesion,
  Tienda,
  Usuario,
  UsuarioTienda,
  Vehiculo,
  Vendedor,
} from "./tipos";

interface Cruda {
  codigo: string;
  nombre: string;
  marca: string;
  referencia: string;
  precio: number;
  categoria: Categoria;
  foto: string | null;
  fotos: string[];
  vehiculo: Vehiculo | null;
  sistema: string;
  grupo: string;
  existencias: { almacen: string; cantidad: number }[];
}

const catalogo = bruto as Cruda[];
const porCodigo = new Map(catalogo.map((p) => [p.codigo, p]));
const porGrupo = new Map<string, Cruda[]>();
for (const p of catalogo) porGrupo.set(p.grupo, [...(porGrupo.get(p.grupo) ?? []), p]);

export class ErrorApi extends Error {
  constructor(public codigo: "sin_conexion" | "bloqueada" | "credenciales" | "no_existe" | "sin_permiso" | "invalido", mensaje: string) {
    super(mensaje);
  }
}

const DIA = 86400000;
const hace = (dias: number, h = 10, m = 0) => {
  const f = new Date(Date.now() - dias * DIA);
  f.setHours(h, m, 0, 0);
  return f.toISOString();
};
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const redondear = (n: number) => Math.round(n * 100) / 100;
const total = (p: Cruda) => p.existencias.reduce((a, e) => a + e.cantidad, 0);
const existencia = (n: number): Existencia => (n === 0 ? "sin" : n <= 5 ? "pocas" : "disponible");

function resumen(p: Cruda): PiezaResumen {
  const n = total(p);
  return {
    codigo: p.codigo,
    nombre: p.nombre,
    marca: p.marca,
    referencia: p.referencia,
    precio: p.precio,
    existencia: existencia(n),
    cantidadTotal: n,
    categoria: p.categoria,
    foto: p.foto,
    alternativas: (porGrupo.get(p.grupo)?.length ?? 1) - 1,
  };
}

interface DatosTienda {
  tienda: Tienda;
  limite: number;
  plazoDias: number;
  facturas: Factura[];
  pedidos: Pedido[];
  pagos: Pago[];
  devoluciones: Devolucion[];
  notificaciones: Notificacion[];
  carrito: Map<string, number>;
  descuentoPct: number;
  pideSinVendedor: boolean;
  visitaHoy: string | null;
  nota: string;
  frecuentes: { codigo: string; cada: string; cantidad: number }[];
}

const conFoto = catalogo.filter((p) => p.foto && total(p) > 5);
const elegir = (i: number) => conFoto[(i * 37) % conFoto.length];
const linea = (p: Cruda, cantidad: number): LineaCarrito => ({
  pieza: resumen(p),
  cantidad,
  subtotal: redondear(p.precio * cantidad),
  porConfirmar: cantidad > total(p),
});

function pedidoSemilla(id: string, dias: number, h: number, m: number, estado: Pedido["estado"], canal: Pedido["canal"], piezas: [number, number][], tienda: string, factura: string | null): Pedido {
  const lineas = piezas.map(([i, c]) => linea(elegir(i), c));
  const subtotal = redondear(lineas.reduce((a, l) => a + l.subtotal, 0));
  const itbis = redondear(subtotal * ITBIS);
  const recibido = hace(dias, h, m);
  const orden: Pedido["estado"][] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];
  const hasta = estado === "rechazado" || estado === "en_espera_de_credito" ? 0 : orden.indexOf(estado);
  const historial = orden.slice(0, hasta + 1).map((e, k) => ({ estado: e, fecha: new Date(new Date(recibido).getTime() + k * 7 * 3600000).toISOString() }));
  if (estado === "rechazado" || estado === "en_espera_de_credito") historial.push({ estado, fecha: recibido });
  return {
    id,
    tienda,
    canal,
    estado,
    recibido,
    fueraDeHorario: fueraDeHorario(recibido),
    almacen: "Duarte",
    lineas,
    subtotal,
    itbis,
    total: redondear(subtotal + itbis),
    ordenSap: hasta >= 1 ? String(58000 + Number(id.slice(-3))) : null,
    enCola: false,
    factura,
    historial,
  };
}

function crearTienda(id: string): DatosTienda {
  const base: Record<string, { t: Tienda; limite: number; plazo: number }> = {
    rap: {
      t: { id: "rap", nombre: "Repuestos Rap", razonSocial: "Repuestos Rap, SRL", rnc: "1-31-48207-5", ciudad: "Santiago", direccion: "Av. Estrella Sadhalá 112, Santiago", cliente: "C-00418", vendedor: { nombre: "Luis Almonte", telefono: "809-555-0177" }, estadoCuenta: "activa", telefono: "809-555-0142", contacto: "Ramón Rodríguez" },
      limite: 350000,
      plazo: 30,
    },
    santiago: {
      t: { id: "santiago", nombre: "Repuestos y Accesorios Santiago", razonSocial: "Repuestos y Accesorios Santiago, SRL", rnc: "1-30-77412-8", ciudad: "Santiago", direccion: "Calle del Sol 58, Santiago", cliente: "C-00233", vendedor: { nombre: "Luis Almonte", telefono: "809-555-0177" }, estadoCuenta: "activa" },
      limite: 400000,
      plazo: 30,
    },
    kyp: {
      t: { id: "kyp", nombre: "Repuestos KyP", razonSocial: "Repuestos KyP, SRL", rnc: "1-32-10984-1", ciudad: "Santo Domingo", direccion: "Av. Duarte 401, Santo Domingo", cliente: "C-00702", vendedor: { nombre: "Carmen Peña", telefono: "809-555-0143" }, estadoCuenta: "activa" },
      limite: 0,
      plazo: 0,
    },
    nueva: {
      t: { id: "nueva", nombre: "Repuestos Norteños", razonSocial: "Repuestos Norteños, SRL", rnc: "1-31-90455-2", ciudad: "Santiago", direccion: "Av. 27 de Febrero 210, Santiago", cliente: "Por asignar", vendedor: { nombre: "Luis Almonte", telefono: "809-555-0177" }, estadoCuenta: "pendiente" },
      limite: 0,
      plazo: 0,
    },
  };
  const b = base[id] ?? base.rap;
  const d: DatosTienda = { tienda: b.t, limite: b.limite, plazoDias: b.plazo, facturas: [], pedidos: [], pagos: [], devoluciones: [], notificaciones: [], carrito: new Map(), descuentoPct: 0, pideSinVendedor: id !== "santiago", visitaHoy: null, nota: "", frecuentes: [] };
  const f = (numero: string, dias: number, monto: number, pedido: string | null, tipo: Factura["tipo"] = "factura"): Factura => ({
    numero,
    tipo,
    fecha: hace(dias),
    vence: hace(dias - b.plazo),
    monto,
    saldo: monto,
    estado: tipo === "factura" && dias > b.plazo ? "vencida" : "pendiente",
    pedido,
  });
  if (id === "rap") {
    d.pedidos = [
      pedidoSemilla("P-26-10871", 1, 23, 40, "en_preparacion", "app", [[1, 7], [2, 20], [3, 10], [4, 6], [5, 12], [6, 4]], b.t.nombre, null),
      pedidoSemilla("P-26-10852", 2, 3, 10, "despachado", "whatsapp", [[7, 6], [8, 12], [9, 8], [10, 4]], b.t.nombre, "B0100018955"),
      pedidoSemilla("P-26-10831", 13, 15, 20, "entregado", "web", [[11, 10], [12, 4], [13, 6]], b.t.nombre, "B0100018702"),
      pedidoSemilla("P-26-10820", 15, 9, 5, "entregado", "app", [[14, 12], [15, 8], [2, 20], [16, 6]], b.t.nombre, "B0100018231"),
      pedidoSemilla("P-26-10799", 19, 11, 30, "rechazado", "app", [[17, 2], [18, 1]], b.t.nombre, null),
    ];
    d.facturas = [
      f("B0100017904", 56, 41320, null),
      f("B0100018231", 41, 63480, "P-26-10820"),
      f("B0100018702", 19, 98240, "P-26-10831"),
      f("B0100018955", 8, 22640, "P-26-10852"),
      { ...f("B0400000312", 6, -3420, null, "nota_credito"), estado: "pagada", saldo: 0 },
    ];
    d.devoluciones = [
      { id: "DV-0112", factura: "B0100018702", codigo: elegir(11).codigo, nombre: elegir(11).nombre, cantidad: 2, motivo: "No es compatible con el vehículo", estado: "en_revision", notaCredito: null, fecha: hace(0, 9) },
      { id: "DV-0108", factura: "B0100018231", codigo: elegir(14).codigo, nombre: elegir(14).nombre, cantidad: 3, motivo: "Pieza equivocada", estado: "nota_emitida", notaCredito: "B0400000312", fecha: hace(6, 14) },
      { id: "DV-0101", factura: "B0100017904", codigo: elegir(17).codigo, nombre: elegir(17).nombre, cantidad: 1, motivo: "Pieza instalada", estado: "rechazada", notaCredito: null, fecha: hace(20, 10) },
    ];
    d.notificaciones = [
      { id: "n1", tipo: "factura", titulo: "Factura generada", texto: "B0100018955 por RD$ 22,640 · pedido P-26-10852", fecha: hace(0, 9, 10), leida: false, destino: "/facturas" },
      { id: "n2", tipo: "despacho", titulo: "Pedido despachado", texto: "P-26-10852 salió de la Duarte · llega hoy en la tarde", fecha: hace(0, 8, 20), leida: false, destino: "/pedido/P-26-10852" },
      { id: "n3", tipo: "nota_credito", titulo: "Nota de crédito emitida", texto: "B0400000312 por RD$ 3,420 · devolución DV-0108", fecha: hace(1, 16), leida: false, destino: "/facturas" },
      { id: "n4", tipo: "credito", titulo: "Factura cerca de 60 días", texto: "B0100017904 cumple 60 días en 4 días. Si no se paga, la cuenta se bloquea.", fecha: hace(2, 8), leida: true, destino: "/pagar" },
    ];
    d.frecuentes = [
      { codigo: elegir(3).codigo, cada: "Cada 15 días", cantidad: 10 },
      { codigo: elegir(4).codigo, cada: "Cada mes", cantidad: 6 },
      { codigo: elegir(12).codigo, cada: "Cada semana", cantidad: 20 },
      { codigo: elegir(2).codigo, cada: "Cada semana", cantidad: 20 },
    ];
  }
  if (id === "santiago") {
    d.facturas = [f("B0100017511", 64, 41320, null), f("B0100018310", 38, 212480, null), f("B0100018840", 12, 135100, null)];
    d.pedidos = [pedidoSemilla("P-26-10790", 12, 10, 0, "entregado", "app", [[20, 10], [21, 6]], b.t.nombre, "B0100018840")];
    d.frecuentes = [
      { codigo: elegir(3).codigo, cada: "Cada 15 días", cantidad: 10 },
      { codigo: elegir(4).codigo, cada: "Cada mes", cantidad: 6 },
    ];
    d.notificaciones = [{ id: "n1", tipo: "credito", titulo: "Tu cuenta está bloqueada", texto: "La factura B0100017511 pasó de 60 días. Paga para volver a pedir.", fecha: hace(4, 8), leida: false, destino: "/pagar" }];
  }
  if (id === "kyp") {
    d.pedidos = [pedidoSemilla("P-26-10844", 5, 16, 0, "entregado", "app", [[22, 4], [23, 2]], b.t.nombre, "B0100018870")];
    d.facturas = [{ ...f("B0100018870", 5, 9840, "P-26-10844"), saldo: 0, estado: "pagada" }];
    d.frecuentes = [{ codigo: elegir(22).codigo, cada: "Cada mes", cantidad: 4 }];
  }
  return d;
}

const vendedores: Record<string, Vendedor & { meta: number; cartera: string[] }> = {
  "5": { codigo: "5", nombre: "Luis Almonte", ruta: "Santiago norte", comisionPct: 2.5, topeDescuento: 5, meta: 1500000, cartera: ["rap", "santiago", "nueva"] },
};
const DESCUENTO_MAXIMO = 15;
const CARTERA_BASE: Record<string, string[]> = { "5": ["rap", "santiago", "nueva"] };
const agregados = new Set<string>();
const demanda: DemandaNoAtendida[] = [];

const usuarios: Record<string, { clave: string; nombre: string; rol: Usuario["rol"]; tienda: string; vendedor?: string }> = {
  "vendedor@lcdc.demo": { clave: "Pista2026", nombre: "Luis Almonte", rol: "lcdc-vendedor", tienda: "rap", vendedor: "5" },
  "dueno@rap.demo": { clave: "Pista2026", nombre: "Ramón Rodríguez", rol: "tienda-dueno", tienda: "rap" },
  "compras@rap.demo": { clave: "Pista2026", nombre: "Yokasta Pérez", rol: "tienda-comprador", tienda: "rap" },
  "dueno@santiago.demo": { clave: "Pista2026", nombre: "Miguel Tavárez", rol: "tienda-dueno", tienda: "santiago" },
  "dueno@kyp.demo": { clave: "Pista2026", nombre: "Katherine Paulino", rol: "tienda-dueno", tienda: "kyp" },
  "nuevo@nortenos.demo": { clave: "Pista2026", nombre: "José Núñez", rol: "tienda-dueno", tienda: "nueva" },
};

const USUARIOS_BASE = { ...usuarios };

const estado = {
  tiendas: new Map<string, DatosTienda>(),
  actual: null as DatosTienda | null,
  usuario: null as Usuario | null,
  vendedor: null as string | null,
  sinConexion: false,
  consecutivo: 10874,
};

export const demo = {
  ponerSinConexion(v: boolean) {
    estado.sinConexion = v;
  },
  sinConexion: () => estado.sinConexion,
  reiniciar() {
    estado.tiendas.clear();
    estado.actual = null;
    estado.usuario = null;
    estado.vendedor = null;
    estado.sinConexion = false;
    for (const u of Object.keys(usuarios)) delete usuarios[u];
    Object.assign(usuarios, USUARIOS_BASE);
    agregados.clear();
    demanda.length = 0;
    for (const [codigo, base] of Object.entries(CARTERA_BASE)) vendedores[codigo].cartera = [...base];
  },
  restaurar(usuario: Usuario, tiendaId: string) {
    estado.usuario = usuario;
    estado.vendedor = usuarios[usuario.usuario]?.vendedor ?? null;
    if (!estado.tiendas.has(tiendaId)) estado.tiendas.set(tiendaId, crearTienda(tiendaId));
    estado.actual = estado.tiendas.get(tiendaId)!;
  },
};

const espera = (ms = 260) => new Promise<void>((r) => setTimeout(r, ms));
async function red<T>(f: () => T, ms?: number): Promise<T> {
  await espera(ms);
  if (estado.sinConexion) throw new ErrorApi("sin_conexion", "Sin conexión");
  return f();
}
function tienda(): DatosTienda {
  if (!estado.actual) throw new ErrorApi("credenciales", "Inicia sesión");
  return estado.actual;
}

const publico = ({ codigo, nombre, ruta, comisionPct, topeDescuento }: Vendedor): Vendedor => ({ codigo, nombre, ruta, comisionPct, topeDescuento });

function vendedorActual() {
  return estado.vendedor ? vendedores[estado.vendedor] : null;
}
function deCartera(id: string): DatosTienda {
  const v = vendedorActual();
  if (!v) throw new ErrorApi("sin_permiso", "Solo para vendedores");
  if (!v.cartera.includes(id)) throw new ErrorApi("sin_permiso", "Ese cliente no está en tu cartera");
  if (!estado.tiendas.has(id)) estado.tiendas.set(id, crearTienda(id));
  return estado.tiendas.get(id)!;
}

function diasDesde(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DIA);
}

function calcularCredito(d: DatosTienda): Credito {
  const saldo = d.facturas.reduce((a, f) => a + f.saldo, 0);
  const abiertos = d.pedidos.filter((p) => ["recibido", "aprobado", "en_preparacion"].includes(p.estado) && !p.factura).reduce((a, p) => a + p.total, 0);
  const usado = redondear(Math.max(0, saldo + abiertos));
  const vencidas60 = d.facturas.filter((f) => f.tipo === "factura" && f.saldo > 0 && diasDesde(f.fecha) >= 60).length;
  return {
    limite: d.limite,
    usado,
    disponible: redondear(Math.max(0, d.limite - usado)),
    plazoDias: d.plazoDias,
    bloqueada: vencidas60 > 0,
    facturasVencidas: d.facturas.filter((f) => f.estado === "vencida" && f.saldo > 0).length,
    vencido: redondear(d.facturas.filter((f) => f.estado === "vencida").reduce((a, f) => a + f.saldo, 0)),
  };
}

function calcularCarrito(d: DatosTienda): Carrito {
  const lineas: LineaCarrito[] = [];
  for (const [codigo, cantidad] of d.carrito) {
    const p = porCodigo.get(codigo);
    if (p) lineas.push(linea(p, cantidad));
  }
  const subtotal = redondear(lineas.reduce((a, l) => a + l.subtotal, 0));
  const v = vendedorActual();
  const pct = v ? d.descuentoPct : 0;
  const descuento = redondear((subtotal * pct) / 100);
  const itbis = redondear((subtotal - descuento) * ITBIS);
  const tot = redondear(subtotal - descuento + itbis);
  const cr = calcularCredito(d);
  return {
    lineas,
    unidades: lineas.reduce((a, l) => a + l.cantidad, 0),
    subtotal,
    itbis,
    total: tot,
    pasaDelDisponiblePor: d.limite > 0 ? redondear(Math.max(0, tot - cr.disponible)) : 0,
    descuentoPct: pct,
    descuento,
    pasaTopeDescuento: !!v && pct > v.topeDescuento,
  };
}

function coincide(p: Cruda, f: FiltrosCatalogo): boolean {
  if (f.categoria && p.categoria !== f.categoria) return false;
  if (f.marca && p.marca !== f.marca) return false;
  if (f.soloDisponibles && total(p) === 0) return false;
  if (f.vehiculo?.marca) {
    if (!p.vehiculo || p.vehiculo.marca !== f.vehiculo.marca) return false;
    if (f.vehiculo.modelo && p.vehiculo.modelo !== f.vehiculo.modelo) return false;
    if (f.vehiculo.motor && p.vehiculo.motor !== f.vehiculo.motor) return false;
  }
  if (f.q?.trim()) {
    const q = norm(f.q.trim());
    const texto = norm(`${p.codigo} ${p.referencia} ${p.nombre} ${p.marca} ${p.vehiculo ? p.vehiculo.marca + " " + p.vehiculo.modelo : ""}`);
    const compacto = texto.replace(/[^a-z0-9]/g, "");
    if (!q.split(/\s+/).every((t) => texto.includes(t) || compacto.includes(t.replace(/[^a-z0-9]/g, "")))) return false;
  }
  return true;
}

function nuevoId(prefijo: string, n: number) {
  return `${prefijo}-${String(n).padStart(4, "0")}`;
}

function usuariosDe(id: string): UsuarioTienda[] {
  return Object.entries(usuarios)
    .filter(([, u]) => u.tienda === id && u.rol !== "lcdc-vendedor")
    .map(([usuario, u]) => ({ usuario, nombre: u.nombre, rol: u.rol }));
}

function clienteDe(id: string): ClienteCartera {
  const d = deCartera(id);
  const cr = calcularCredito(d);
  const ultimo = d.pedidos.find((p) => p.estado !== "rechazado");
  return {
    id,
    nombre: d.tienda.nombre,
    ciudad: d.tienda.ciudad,
    direccion: d.tienda.direccion,
    cliente: d.tienda.cliente,
    estado: d.tienda.estadoCuenta === "pendiente" ? "pendiente" : cr.bloqueada ? "bloqueada" : "activa",
    limite: cr.limite,
    disponible: cr.disponible,
    vencido: redondear(d.facturas.filter((f) => f.estado === "vencida").reduce((a, f) => a + f.saldo, 0)),
    ultimoPedido: ultimo ? { id: ultimo.id, fecha: ultimo.recibido, total: ultimo.total } : null,
    pideSinVendedor: d.pideSinVendedor,
    visitaHoy: d.visitaHoy,
    enCarrito: d.carrito.size,
  };
}

function ficha(id: string): FichaCliente {
  const d = deCartera(id);
  return {
    cliente: clienteDe(id),
    tienda: d.tienda,
    credito: calcularCredito(d),
    usuarios: usuariosDe(id),
    vencidas: d.facturas.filter((f) => f.estado === "vencida" && f.saldo > 0),
    pedidos: d.pedidos.slice(0, 5),
    frecuentes: d.frecuentes.map((f) => ({ pieza: resumen(porCodigo.get(f.codigo)!), cada: f.cada, cantidad: f.cantidad })),
    nota: d.nota,
  };
}

function listarCartera(): ClienteCartera[] {
  const v = vendedorActual();
  if (!v) throw new ErrorApi("sin_permiso", "Solo para vendedores");
  return v.cartera.map(clienteDe);
}

const vacio: RespuestaAsistente = { texto: "", piezas: [], filas: [], accion: null };
const sinonimos: Record<string, string> = { pastilla: "banda", pastillas: "bandas", balata: "banda", balatas: "bandas", acumulador: "bateria", shock: "amortiguador", shocks: "amortiguadores" };
const AYUDA = "Puedo buscarte una pieza por código, referencia o nombre, decirte cuánto debes, dónde va tu pedido o qué te falta de lo que pides siempre.";

function responder(id: string): RespuestaAsistente {
  const d = tienda();
  if (id === "falta") {
    const faltan = d.frecuentes.filter((f) => !d.carrito.has(f.codigo));
    if (faltan.length === 0) return { ...vacio, texto: d.frecuentes.length ? "Ya tienes en el carrito todo lo que sueles pedir." : "Todavía no tienes compras frecuentes. Cuando repitas pedidos, aparecen aquí." };
    return { ...vacio, texto: `Según tus últimos pedidos, estas ${faltan.length} piezas las pides seguido y no las tienes en el carrito:`, piezas: faltan.map((f) => ({ pieza: resumen(porCodigo.get(f.codigo)!), cantidad: f.cantidad })), accion: { tipo: "agregar_todo", etiqueta: "Agregar todo al carrito" } };
  }
  if (id === "pedido") {
    const p = d.pedidos.find((x) => !["entregado", "rechazado"].includes(x.estado)) ?? d.pedidos[0];
    if (!p) return { ...vacio, texto: "Todavía no tienes pedidos." };
    const nombres: Record<string, string> = { recibido: "Recibido", en_espera_de_credito: "En espera de crédito", aprobado: "Aprobado", en_preparacion: "En preparación", despachado: "Despachado", entregado: "Entregado", rechazado: "Rechazado" };
    return { ...vacio, texto: `Tu pedido más reciente en curso es ${p.id}.`, filas: [{ etiqueta: "Estado", valor: nombres[p.estado] }, { etiqueta: "Almacén", valor: p.almacen }, { etiqueta: "Líneas", valor: String(p.lineas.length) }, { etiqueta: "Total", valor: `RD$ ${p.total.toLocaleString("en-US")}` }], accion: { tipo: "ir", etiqueta: "Ver el pedido", destino: `/pedido/${p.id}` } };
  }
  if (id === "debo") {
    const cr = calcularCredito(d);
    const vencido = d.facturas.filter((f) => f.estado === "vencida").reduce((a, f) => a + f.saldo, 0);
    return { ...vacio, texto: d.limite > 0 ? "Este es el resumen de tu cuenta:" : "Tu tienda no tiene crédito: pagas cada pedido antes del despacho.", filas: [{ etiqueta: "Saldo", valor: `RD$ ${cr.usado.toLocaleString("en-US")}` }, { etiqueta: "Vencido", valor: `RD$ ${vencido.toLocaleString("en-US")}` }, { etiqueta: "Disponible", valor: `RD$ ${cr.disponible.toLocaleString("en-US")}` }], accion: vencido > 0 && estado.usuario?.rol === "tienda-dueno" ? { tipo: "ir", etiqueta: "Pagar facturas", destino: "/pagar" } : { tipo: "ir", etiqueta: "Ver estado de cuenta", destino: "/facturas" } };
  }
  return { ...vacio, texto: "Dime el código, la referencia de fábrica o el nombre de la pieza. Por ejemplo: pastillas de freno Tucson." };
}

function conversar(texto: string): RespuestaAsistente {
  const d = tienda();
  const i = intencion(texto);
  if (i.tipo === "debo" || i.tipo === "pedido" || i.tipo === "falta") return responder(i.tipo);
  if (i.tipo === "repetir") {
    const p = d.pedidos.find((x) => x.estado !== "rechazado");
    if (!p) return { ...vacio, texto: "Todavía no tienes pedidos para repetir." };
    return { ...vacio, texto: `Tu último pedido fue ${p.id}, con ${p.lineas.length} líneas. Ajusta las cantidades si quieres y lo agrego al carrito:`, piezas: p.lineas.filter((l) => porCodigo.has(l.pieza.codigo)).map((l) => ({ pieza: resumen(porCodigo.get(l.pieza.codigo)!), cantidad: l.cantidad })), accion: { tipo: "agregar_todo", etiqueta: "Agregar todo al carrito" } };
  }
  if (i.tipo === "vendedor") return { ...vacio, texto: `Tu vendedor en LCDC Autopartes es ${d.tienda.vendedor.nombre}.`, filas: [{ etiqueta: "Vendedor", valor: d.tienda.vendedor.nombre }, { etiqueta: "Teléfono", valor: d.tienda.vendedor.telefono }] };
  if (i.tipo === "saludo") return { ...vacio, texto: `Hola. ${AYUDA}` };
  if (i.tipo === "gracias") return { ...vacio, texto: "A la orden. Si necesitas otra pieza o revisar tu cuenta, escríbeme." };
  if (i.tipo === "ayuda") return { ...vacio, texto: AYUDA };
  if (i.tipo !== "buscar" || !i.q) return responder("buscar");
  const orden = (a: Cruda, b: Cruda) => Number(total(b) > 0) - Number(total(a) > 0) || Number(!!b.foto) - Number(!!a.foto);
  const q = i.q;
  const otra = q.split(" ").map((x) => sinonimos[x] ?? x).join(" ");
  let hallados = catalogo.filter((p) => coincide(p, { q }));
  if (hallados.length === 0 && otra !== q) hallados = catalogo.filter((p) => coincide(p, { q: otra }));
  let exacto = true;
  if (hallados.length === 0) {
    exacto = false;
    const partes = i.q.split(" ").filter((x) => x.length > 2);
    const puntos = (p: Cruda) => partes.filter((x) => coincide(p, { q: x })).length;
    hallados = catalogo.map((p) => ({ p, n: puntos(p) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || orden(a.p, b.p)).map((x) => x.p);
  } else hallados = [...hallados].sort(orden);
  if (hallados.length === 0) return { ...vacio, texto: `No encontré nada en el catálogo para «${i.q}». Prueba con el código, la referencia de fábrica o el vehículo.`, accion: { tipo: "ir", etiqueta: "Buscar por vehículo", destino: "/vehiculo" } };
  const primeras = hallados.slice(0, 4);
  const cuantas = hallados.length === 1 ? "1 pieza" : `${hallados.length} piezas`;
  return { ...vacio, texto: exacto ? (hallados.length > 4 ? `Encontré ${cuantas} para «${i.q}». Estas son las primeras 4:` : `Encontré ${cuantas} para «${i.q}»:`) : `No tengo una coincidencia exacta para «${i.q}». Esto es lo más parecido:`, piezas: primeras.map((p) => ({ pieza: resumen(p), cantidad: 1 })), accion: exacto && hallados.length > 4 ? { tipo: "ir", etiqueta: `Ver las ${hallados.length} en el catálogo`, destino: `/buscar?q=${encodeURIComponent(i.q)}` } : null };
}

export const apiLocal: Api = {
  entrar: (usuario, clave) =>
    red(() => {
      const u = usuarios[usuario.trim().toLowerCase()];
      if (!u || u.clave !== clave) throw new ErrorApi("credenciales", "Usuario o contraseña incorrectos");
      const us: Usuario = { usuario: usuario.trim().toLowerCase(), nombre: u.nombre, rol: u.rol };
      demo.restaurar(us, u.tienda);
      return { token: "demo-" + u.tienda, usuario: us, tienda: tienda().tienda, ...(u.vendedor ? { vendedor: publico(vendedores[u.vendedor]) } : {}) } satisfies Sesion;
    }, 500),

  buscarTiendaPorRnc: (rnc) =>
    red(() => {
      const limpio = rnc.replace(/\D/g, "");
      if (limpio.length !== 9 && limpio.length !== 11) throw new ErrorApi("invalido", "El RNC tiene 9 dígitos y la cédula 11");
      if (limpio === "000000000") return null;
      return { razonSocial: "Repuestos Norteños, SRL", rnc: limpio.replace(/^(\d)(\d{2})(\d{5})(\d)$/, "$1-$2-$3-$4"), direccion: "Av. 27 de Febrero 210, Santiago", cliente: "No es cliente todavía", vendedor: "Luis Almonte" };
    }, 600),

  solicitarRegistro: () => red(() => ({ solicitud: "SR-0391", recibida: new Date().toISOString() }), 600),

  opcionesVehiculo: (v) =>
    red(() => {
      const con = catalogo.filter((p) => p.vehiculo);
      const unicos = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, "es"));
      return {
        marcas: unicos(con.map((p) => p.vehiculo!.marca)),
        modelos: v.marca ? unicos(con.filter((p) => p.vehiculo!.marca === v.marca).map((p) => p.vehiculo!.modelo)) : [],
        motores: v.marca && v.modelo ? unicos(con.filter((p) => p.vehiculo!.marca === v.marca && p.vehiculo!.modelo === v.modelo).map((p) => p.vehiculo!.motor).filter(Boolean)) : [],
      };
    }, 120),

  buscarPiezas: (f) =>
    red(() => {
      const sinMarca = catalogo.filter((p) => coincide(p, { ...f, marca: undefined }));
      const lista = f.marca ? sinMarca.filter((p) => p.marca === f.marca) : sinMarca;
      const orden = [...lista].sort((a, b) => Number(total(b) > 0) - Number(total(a) > 0) || Number(!!b.foto) - Number(!!a.foto) || a.nombre.localeCompare(b.nombre, "es"));
      return { total: orden.length, piezas: orden.slice(0, 60).map(resumen), marcas: [...new Set(sinMarca.map((p) => p.marca).filter(Boolean))].sort() };
    }, 420),

  pieza: (codigo) =>
    red(() => {
      const p = porCodigo.get(codigo);
      if (!p) throw new ErrorApi("no_existe", "Esa pieza no existe");
      const grupo = (porGrupo.get(p.grupo) ?? []).filter((x) => x.codigo !== p.codigo);
      const relacionadas = catalogo
        .filter((x) => x.codigo !== p.codigo && x.categoria !== p.categoria && p.vehiculo && x.vehiculo && x.vehiculo.marca === p.vehiculo.marca && x.vehiculo.modelo === p.vehiculo.modelo && total(x) > 0)
        .sort((a, b) => Number(!!b.foto) - Number(!!a.foto))
        .slice(0, 6);
      const compat = p.vehiculo ? [`${p.vehiculo.marca} ${p.vehiculo.modelo}${p.vehiculo.motor ? " · " + p.vehiculo.motor : ""}`] : ["Producto genérico: sirve para varios vehículos"];
      return { ...resumen(p), fotos: p.fotos, almacenes: p.existencias, alternativasDetalle: grupo.map(resumen), compatibilidad: compat, vehiculo: p.vehiculo, seCompraCon: relacionadas.map(resumen) } satisfies PiezaDetalle;
    }),

  frecuentes: () =>
    red(() => tienda().frecuentes.map((f) => ({ pieza: resumen(porCodigo.get(f.codigo)!), cada: f.cada, cantidad: f.cantidad })) satisfies Frecuente[]),

  comprarDeNuevo: () =>
    red(() => {
      const vistos = new Set<string>();
      const out: PiezaResumen[] = [];
      for (const p of tienda().pedidos)
        for (const l of p.lineas) {
          if (vistos.has(l.pieza.codigo)) continue;
          vistos.add(l.pieza.codigo);
          out.push(resumen(porCodigo.get(l.pieza.codigo)!));
        }
      return out.slice(0, 10);
    }),

  carrito: () => red(() => calcularCarrito(tienda()), 120),

  ponerEnCarrito: (codigo, cantidad) =>
    red(() => {
      if (!porCodigo.has(codigo)) throw new ErrorApi("no_existe", "Esa pieza no existe");
      if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 9999) throw new ErrorApi("invalido", "La cantidad va de 1 a 9,999");
      tienda().carrito.set(codigo, cantidad);
      return calcularCarrito(tienda());
    }, 80),

  quitarDelCarrito: (codigo) =>
    red(() => {
      tienda().carrito.delete(codigo);
      return calcularCarrito(tienda());
    }, 80),

  validarRapido: (texto) =>
    red(() => {
      const out: LineaRapida[] = [];
      const porRef = new Map<string, Cruda>();
      for (const p of catalogo) if (p.referencia && !porRef.has(norm(p.referencia))) porRef.set(norm(p.referencia), p);
      texto
        .split(/\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((l, i) => {
          const m = l.match(/^(\S+?)(?:\s*[x×*,;\t ]\s*(\d{1,4}))?$/i);
          const codigo = (m ? m[1] : l.split(/\s+/)[0]).toUpperCase();
          const cantidad = m && m[2] ? Math.max(1, Number(m[2])) : 1;
          const p = porCodigo.get(codigo) ?? porRef.get(norm(codigo));
          if (!p) {
            const cerca = catalogo.find((x) => x.codigo.startsWith(codigo.slice(0, Math.max(4, codigo.length - 2))));
            out.push({ linea: i + 1, codigo, cantidad, resultado: "no_existe", pieza: null, sugerencia: cerca ? cerca.codigo : null });
          } else {
            out.push({ linea: i + 1, codigo: p.codigo, cantidad, resultado: cantidad > total(p) ? "sin_existencia" : "encontrado", pieza: resumen(p), sugerencia: null });
          }
        });
      return out;
    }, 400),

  enviarPedido: () =>
    red(() => {
      const d = tienda();
      const v = vendedorActual();
      if (d.tienda.estadoCuenta === "pendiente") throw new ErrorApi("sin_permiso", v ? "La cuenta de este cliente todavía está en revisión" : "Tu cuenta todavía está en revisión");
      const c = calcularCarrito(d);
      if (c.lineas.length === 0) throw new ErrorApi("invalido", "El carrito está vacío");
      const cr = calcularCredito(d);
      if (cr.bloqueada) throw new ErrorApi("bloqueada", v ? "Este cliente está bloqueado por facturas de más de 60 días" : "Tu cuenta está bloqueada por facturas de más de 60 días");
      const ahora = new Date().toISOString();
      const enEspera = d.limite > 0 && c.total > cr.disponible;
      estado.consecutivo += 1;
      const id = `P-26-${estado.consecutivo}`;
      const p: Pedido = {
        id,
        tienda: d.tienda.nombre,
        canal: "app",
        estado: enEspera ? "en_espera_de_credito" : "recibido",
        recibido: ahora,
        fueraDeHorario: fueraDeHorario(ahora),
        almacen: "Duarte",
        lineas: c.lineas,
        subtotal: c.subtotal,
        itbis: c.itbis,
        total: c.total,
        ordenSap: null,
        enCola: false,
        factura: null,
        historial: [{ estado: enEspera ? "en_espera_de_credito" : "recibido", fecha: ahora }],
        descuentoPct: c.descuentoPct ?? 0,
        descuento: c.descuento ?? 0,
        descuentoPorAprobar: !!c.pasaTopeDescuento,
        tomadoPor: v ? v.nombre : null,
      };
      if (d.limite === 0) {
        const numero = "B01000" + (18990 + d.facturas.length + estado.consecutivo - 10874);
        d.facturas.unshift({ numero, tipo: "factura", fecha: ahora, vence: ahora, monto: c.total, saldo: c.total, estado: "pendiente", pedido: id });
        p.factura = numero;
      }
      d.pedidos.unshift(p);
      d.carrito.clear();
      d.descuentoPct = 0;
      d.notificaciones.unshift({
        id: "n" + Date.now(),
        tipo: enEspera ? "credito" : "despacho",
        titulo: enEspera ? "Tu pedido quedó en espera de crédito" : "Pedido recibido",
        texto: enEspera ? `${id} pasa tu disponible por RD$ ${redondear(c.total - cr.disponible).toLocaleString("en-US")}` : `${id} · ${c.lineas.length} líneas · el almacén lo procesa${p.fueraDeHorario ? " a primera hora" : " hoy"}`,
        fecha: ahora,
        leida: false,
        destino: `/pedido/${id}`,
      });
      return p;
    }, 700),

  pedidos: () => red(() => tienda().pedidos),

  pedido: (id) =>
    red(() => {
      const p = tienda().pedidos.find((x) => x.id === id);
      if (!p) throw new ErrorApi("no_existe", "Ese pedido no existe");
      return p;
    }),

  repetirPedido: (id) =>
    red(() => {
      const d = tienda();
      const p = d.pedidos.find((x) => x.id === id);
      if (!p) throw new ErrorApi("no_existe", "Ese pedido no existe");
      for (const l of p.lineas) d.carrito.set(l.pieza.codigo, (d.carrito.get(l.pieza.codigo) ?? 0) + l.cantidad);
      return calcularCarrito(d);
    }),

  credito: () => red(() => calcularCredito(tienda()), 150),

  facturas: () => red(() => tienda().facturas),

  pagar: (datos) =>
    red(() => {
      const d = tienda();
      if (estado.usuario?.rol !== "tienda-dueno") throw new ErrorApi("sin_permiso", "Solo el dueño de la tienda puede pagar");
      const elegidas = d.facturas.filter((f) => datos.facturas.includes(f.numero) && f.saldo > 0);
      if (elegidas.length === 0) throw new ErrorApi("invalido", "Elige al menos una factura con saldo");
      const monto = redondear(elegidas.reduce((a, f) => a + f.saldo, 0));
      const pago: Pago = { id: nuevoId("PG", 91 + d.pagos.length), metodo: datos.metodo, monto, estado: "por_validar", facturas: elegidas.map((f) => f.numero), fecha: new Date().toISOString(), motivo: null };
      if (datos.metodo === "tarjeta") {
        const numero = (datos.tarjeta ?? "").replace(/\D/g, "");
        if (numero.endsWith("0000")) {
          pago.estado = "rechazado";
          pago.motivo = "Fondos insuficientes (código 51)";
        } else {
          pago.estado = "aprobado";
          for (const f of elegidas) {
            f.saldo = 0;
            f.estado = "pagada";
          }
          if (d.limite === 0)
            for (const f of elegidas) {
              const ped = d.pedidos.find((x) => x.id === f.pedido && x.estado === "recibido");
              if (ped) {
                ped.estado = "aprobado";
                ped.historial.push({ estado: "aprobado", fecha: new Date().toISOString() });
              }
            }
          d.notificaciones.unshift({ id: "n" + Date.now(), tipo: "pago", titulo: "Pago aprobado", texto: `RD$ ${monto.toLocaleString("en-US")} aplicado a ${elegidas.length} factura${elegidas.length > 1 ? "s" : ""}`, fecha: pago.fecha, leida: false, destino: "/facturas" });
        }
      }
      d.pagos.unshift(pago);
      return pago;
    }, 1100),

  pago: (id) =>
    red(() => {
      const p = tienda().pagos.find((x) => x.id === id);
      if (!p) throw new ErrorApi("no_existe", "Ese pago no existe");
      return p;
    }, 100),

  devoluciones: () => red(() => tienda().devoluciones),

  solicitarDevolucion: (datos) =>
    red(() => {
      const d = tienda();
      const f = d.facturas.find((x) => x.numero === datos.factura);
      const ped = f?.pedido ? d.pedidos.find((p) => p.id === f.pedido) : null;
      const l = ped?.lineas.find((x) => x.pieza.codigo === datos.codigo);
      if (!f || !l) throw new ErrorApi("invalido", "Esa pieza no está en la factura");
      const yaDevuelto = d.devoluciones.filter((x) => x.factura === datos.factura && x.codigo === datos.codigo && x.estado !== "rechazada").reduce((a, x) => a + x.cantidad, 0);
      if (datos.cantidad < 1 || datos.cantidad > l.cantidad - yaDevuelto) throw new ErrorApi("invalido", `Puedes devolver hasta ${l.cantidad - yaDevuelto} de esta factura`);
      const dv: Devolucion = { id: nuevoId("DV", 113 + d.devoluciones.length), factura: datos.factura, codigo: datos.codigo, nombre: l.pieza.nombre, cantidad: datos.cantidad, motivo: datos.motivo, estado: "recibida", notaCredito: null, fecha: new Date().toISOString() };
      d.devoluciones.unshift(dv);
      return dv;
    }, 600),

  notificaciones: () => red(() => tienda().notificaciones),

  marcarLeidas: () =>
    red(() => {
      for (const n of tienda().notificaciones) n.leida = true;
    }, 50),

  preguntasAsistente: () =>
    red(
      () => [
        { id: "debo", texto: "¿Cuánto debo?" },
        { id: "pedido", texto: "¿Dónde va mi pedido?" },
        { id: "falta", texto: "¿Qué me falta de lo que pido siempre?" },
        { id: "buscar", texto: "Buscar una pieza" },
      ],
      100
    ),

  cartera: () => red(() => listarCartera(), 200),

  atender: (tiendaId) =>
    red(() => {
      const d = deCartera(tiendaId);
      estado.actual = d;
      return { token: "demo-" + tiendaId, usuario: estado.usuario!, tienda: d.tienda, vendedor: publico(vendedorActual()!) } satisfies Sesion;
    }, 150),

  resumenVendedor: () =>
    red(() => {
      const v = vendedorActual();
      if (!v) throw new ErrorApi("sin_permiso", "Solo para vendedores");
      const hoy = new Date();
      const tiendas = v.cartera.map(deCartera);
      const delMes = tiendas.flatMap((d) => d.pedidos).filter((p) => p.estado !== "rechazado" && new Date(p.recibido).getMonth() === hoy.getMonth() && new Date(p.recibido).getFullYear() === hoy.getFullYear());
      const ventasMes = redondear(delMes.reduce((a, p) => a + p.subtotal - (p.descuento ?? 0), 0));
      return {
        ventasMes,
        meta: v.meta,
        comisionMes: redondear((ventasMes * v.comisionPct) / 100),
        pedidosHoy: delMes.filter((p) => p.tomadoPor === v.nombre && new Date(p.recibido).toDateString() === hoy.toDateString()),
        visitasHechas: tiendas.filter((d) => d.visitaHoy).length,
        visitasTotal: tiendas.length,
        demanda: [...demanda],
      };
    }, 200),

  registrarVisita: (tiendaId) =>
    red(() => {
      deCartera(tiendaId).visitaHoy = new Date().toISOString();
      return listarCartera();
    }, 150),

  ponerDescuento: (pct) =>
    red(() => {
      if (!vendedorActual()) throw new ErrorApi("sin_permiso", "Solo un vendedor puede aplicar descuentos");
      const d = tienda();
      d.descuentoPct = Math.max(0, Math.min(DESCUENTO_MAXIMO, Math.round(pct)));
      return calcularCarrito(d);
    }, 80),

  fichaCliente: (tiendaId) => red(() => ficha(tiendaId), 200),

  editarCliente: (tiendaId, datos) =>
    red(() => {
      const d = deCartera(tiendaId);
      const telefono = datos.telefono.trim();
      if (telefono && telefono.replace(/\D/g, "").length !== 10) throw new ErrorApi("invalido", "El teléfono lleva 10 dígitos");
      d.tienda = { ...d.tienda, telefono, contacto: datos.contacto.trim() };
      d.nota = datos.nota.trim();
      return ficha(tiendaId);
    }, 250),

  registrarCliente: (datos) =>
    red(() => {
      const v = vendedorActual();
      if (!v) throw new ErrorApi("sin_permiso", "Solo un vendedor puede registrar clientes");
      const rnc = datos.rnc.replace(/\D/g, "");
      if (rnc.length !== 9 && rnc.length !== 11) throw new ErrorApi("invalido", "El RNC tiene 9 dígitos y la cédula 11");
      if (datos.nombre.trim().length < 3) throw new ErrorApi("invalido", "Escribe el nombre de la tienda");
      if (datos.telefono.replace(/\D/g, "").length !== 10) throw new ErrorApi("invalido", "El teléfono lleva 10 dígitos");
      const existe = [...estado.tiendas.values()].some((x) => x.tienda.rnc.replace(/\D/g, "") === rnc);
      if (existe) throw new ErrorApi("invalido", "Ya hay un cliente con ese RNC");
      const id = "c-" + rnc;
      const d = crearTienda("nueva");
      d.tienda = {
        id,
        nombre: datos.nombre.trim(),
        razonSocial: datos.nombre.trim(),
        rnc: rnc.length === 9 ? rnc.replace(/^(\d)(\d{2})(\d{5})(\d)$/, "$1-$2-$3-$4") : rnc,
        ciudad: datos.ciudad.trim(),
        direccion: datos.direccion.trim(),
        cliente: "Por asignar",
        vendedor: { nombre: v.nombre, telefono: "809-555-0177" },
        estadoCuenta: "pendiente",
        telefono: datos.telefono.trim(),
        contacto: datos.contacto.trim(),
      };
      d.nota = "Registrado por el vendedor. Pendiente de que crédito lo apruebe.";
      estado.tiendas.set(id, d);
      v.cartera.push(id);
      return clienteDe(id);
    }, 500),

  registrarDemanda: (datos) =>
    red(() => {
      const d = deCartera(datos.tiendaId);
      const texto = datos.texto.trim();
      if (texto.length < 3) throw new ErrorApi("invalido", "Escribe qué pieza pidió");
      if (!Number.isInteger(datos.cantidad) || datos.cantidad < 1) throw new ErrorApi("invalido", "La cantidad debe ser 1 o más");
      demanda.unshift({ id: "DM-" + (demanda.length + 1), tienda: d.tienda.nombre, texto, cantidad: datos.cantidad, fecha: new Date().toISOString() });
      return [...demanda];
    }, 200),

  usuariosTienda: () => red(() => usuariosDe(tienda().tienda.id), 150),

  agregarUsuario: (datos) =>
    red(() => {
      if (estado.usuario?.rol !== "tienda-dueno") throw new ErrorApi("sin_permiso", "Solo el dueño de la tienda agrega usuarios");
      const correo = datos.usuario.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new ErrorApi("invalido", "Escribe un correo válido");
      if (datos.nombre.trim().length < 3) throw new ErrorApi("invalido", "Escribe el nombre completo");
      if (usuarios[correo]) throw new ErrorApi("invalido", "Ese correo ya tiene acceso");
      usuarios[correo] = { clave: "Pista2026", nombre: datos.nombre.trim(), rol: datos.rol, tienda: tienda().tienda.id };
      agregados.add(correo);
      return usuariosDe(tienda().tienda.id);
    }, 300),

  quitarUsuario: (usuario) =>
    red(() => {
      if (estado.usuario?.rol !== "tienda-dueno") throw new ErrorApi("sin_permiso", "Solo el dueño de la tienda quita usuarios");
      if (usuario === estado.usuario.usuario) throw new ErrorApi("invalido", "No puedes quitarte a ti mismo");
      const u = usuarios[usuario];
      if (!u || u.tienda !== tienda().tienda.id) throw new ErrorApi("no_existe", "Ese usuario no es de tu tienda");
      delete usuarios[usuario];
      agregados.delete(usuario);
      return usuariosDe(tienda().tienda.id);
    }, 250),

  responderAsistente: (id) => red(() => responder(id), 500),

  preguntarAsistente: (texto) => red(() => conversar(texto), 500),
};
