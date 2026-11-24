import tiendasJson from "./generado/tiendas.json";
import cuentasJson from "./generado/cuentas.json";
import vendedoresJson from "./generado/vendedores.json";
import { azar, catalogo, enDuarte, existencia, nombreCorto, pieza, resumen, semilla } from "./catalogo";
import type { Canal, EstadoPedido, Factura, LineaCarrito } from "@/lib/contrato";
import type {
  Cliente,
  ConfigTransferencias,
  Cuenta,
  DemandaBO,
  DevolucionBO,
  EstadoSAP,
  EventoSAP,
  LineaRegistro,
  MotivoEspera,
  PagoBO,
  PedidoBO,
  ReglaBO,
  Relacionados,
  Solicitud,
  UsuarioBO,
  Vendedor,
} from "@/lib/mayoreo";
import { diasEntre, fueraDeHorario, horaLocal, sumarMinutos } from "@/lib/formato";
import { calcularRelacionados, UMBRAL_RELACIONADOS } from "@/lib/relacionados";

export const ITBIS = 0.18;

export function enRD(local: string) {
  return new Date(`${local}:00-04:00`).toISOString();
}

export const AHORA = enRD("2026-11-20T10:24");
export const SINCRONIZACION = enRD("2026-11-20T07:00");

export const CUENTAS: Cuenta[] = [
  { usuario: "gerencia@lcdc.demo", nombre: "Carolina Peña", rol: "lcdc-gerencia", titulo: "Gerencia comercial" },
  { usuario: "credito@lcdc.demo", nombre: "Wilson Batista", rol: "lcdc-credito", titulo: "Crédito y cobros" },
  { usuario: "ventas@lcdc.demo", nombre: "Marleny Cruz", rol: "lcdc-ventas", titulo: "Ventas" },
  { usuario: "almacen@lcdc.demo", nombre: "Julio Abreu", rol: "lcdc-almacen", titulo: "Almacén Duarte" },
  { usuario: "admin@ampirics.demo", nombre: "Soporte Ampirics", rol: "ampirics-admin", titulo: "Administrador" },
].filter((c) => cuentasJson.cuentas.some((j) => j.usuario === c.usuario)) as Cuenta[];

export const VENDEDOR_DE_PLANTA = "1";
export const TOPE_DESCUENTO = 5;

const EJEMPLO_VENDEDOR: Record<string, Pick<Vendedor, "meta_mes" | "ventas_fuera" | "visitas_previstas" | "visitas_hechas" | "posicion"> & { tope?: number }> = {
  "1": { meta_mes: 1500000, ventas_fuera: 1184300, visitas_previstas: 0, visitas_hechas: 0, posicion: null },
  "5": { meta_mes: 1400000, ventas_fuera: 352400, visitas_previstas: 8, visitas_hechas: 3,
    posicion: { lat: 19.53, lon: -70.74, hora: enRD("2026-11-20T10:12"), visita: "Repuestos Rap", cliente_id: "rap" } },
  "6": { meta_mes: 1100000, ventas_fuera: 281900, visitas_previstas: 7, visitas_hechas: 3,
    posicion: { lat: 19.4, lon: -70.64, hora: enRD("2026-11-20T10:05"), visita: "Repuestos Norteños", cliente_id: "nortenos" } },
  "7": { meta_mes: 700000, ventas_fuera: 304600, visitas_previstas: 6, visitas_hechas: 2,
    posicion: { lat: 19.22, lon: -70.52, hora: enRD("2026-11-20T09:58"), visita: "Auto Repuestos El Cibao", cliente_id: "el-cibao" } },
  "8": { meta_mes: 900000, ventas_fuera: 226800, visitas_previstas: 9, visitas_hechas: 4, tope: 7,
    posicion: { lat: 18.47, lon: -70.03, hora: enRD("2026-11-20T10:18"), visita: "Repuestos KyP", cliente_id: "kyp" } },
  "9": { meta_mes: 300000, ventas_fuera: 148200, visitas_previstas: 6, visitas_hechas: 2,
    posicion: { lat: 18.5, lon: -69.78, hora: enRD("2026-11-20T09:47"), visita: "Repuestos La Fe", cliente_id: "la-fe" } },
  "10": { meta_mes: 450000, ventas_fuera: 318500, visitas_previstas: 5, visitas_hechas: 2,
    posicion: { lat: 18.44, lon: -68.98, hora: enRD("2026-11-20T10:09"), visita: "Importadora Del Este", cliente_id: "del-este" } },
  "11": { meta_mes: 150000, ventas_fuera: 61700, visitas_previstas: 4, visitas_hechas: 1,
    posicion: { lat: 18.81, lon: -71.23, hora: enRD("2026-11-20T09:31"), visita: "Repuestos San Juan", cliente_id: "san-juan" } },
  "12": { meta_mes: 200000, ventas_fuera: 97400, visitas_previstas: 5, visitas_hechas: 2,
    posicion: { lat: 19.79, lon: -70.69, hora: enRD("2026-11-20T10:01"), visita: "En ruta por Puerto Plata", cliente_id: null } },
};

export function construirVendedores(): Vendedor[] {
  return vendedoresJson.map((v) => {
    const { tope, ...ejemplo } = EJEMPLO_VENDEDOR[v.codigo] ?? { meta_mes: 0, ventas_fuera: 0, visitas_previstas: 0, visitas_hechas: 0, posicion: null };
    return { ...v, ...ejemplo, tope_descuento_pct: tope ?? TOPE_DESCUENTO, activo: true };
  });
}

function telefonoConGuiones(numero: string) {
  return numero.length === 10 ? `${numero.slice(0, 3)}-${numero.slice(3, 6)}-${numero.slice(6)}` : numero;
}

function factura(numero: string, fecha: string, vence: string, monto: number): Factura {
  const vencida = new Date(`${vence}T23:59:59-04:00`).getTime() < new Date(AHORA).getTime();
  return { numero, tipo: "factura", fecha, vence, monto, saldo: monto, estado: vencida ? "vencida" : "pendiente", pdf: null };
}

const PILOTO: Record<string, Omit<Cliente, "id" | "nombre" | "ciudad" | "telefono" | "contacto" | "pago" | "precios" | "limite" | "usado" | "plazo_dias" | "bloqueada" | "ultimo_pedido" | "promedio_mes">> = {
  rap: {
    codigo: "C-00418",
    razon_social: "Repuestos Rap, SRL",
    rnc: "1-31-48207-5",
    direccion: "Av. Estrella Sadhalá 112",
    correo: "compras@rap.demo",
    tipo: "Mayorista A",
    lista: "Mayoreo 2",
    vendedor: "Luis Almonte",
    ruta_vendedor: "Ruta Santiago · martes y jueves",
    piloto: true,
    lista_blanca: true,
    bloqueo_automatico: true,
    pide_sin_vendedor: true,
    estado: "activo",
    usuarios: [
      { nombre: "Ramón Rodríguez", rol: "Dueño", telefono: "809-555-0142", correo: "dueno@rap.demo" },
      { nombre: "Yokasta Pérez", rol: "Compradora", telefono: "829-555-0177", correo: "compras@rap.demo" },
    ],
    facturas: [
      factura("B0100017904", "2026-09-23", "2026-10-23", 41320),
      factura("B0100018231", "2026-10-10", "2026-11-09", 63480),
      factura("B0100018702", "2026-11-01", "2026-12-01", 46800),
      factura("B0100018955", "2026-11-12", "2026-12-12", 28400),
    ],
  },
  nortenos: {
    codigo: "C-00377",
    razon_social: "Repuestos Norteños, SRL",
    rnc: "1-31-22984-1",
    direccion: "Calle del Sol 58",
    correo: "compras@nortenos.demo",
    tipo: "Mayorista B",
    lista: "Mayoreo 3",
    vendedor: "Ana Taváres",
    ruta_vendedor: "Ruta Santiago · lunes y miércoles",
    piloto: true,
    lista_blanca: true,
    bloqueo_automatico: true,
    pide_sin_vendedor: true,
    estado: "activo",
    usuarios: [
      { nombre: "Félix Norberto", rol: "Dueño", telefono: "809-555-0161", correo: "dueno@nortenos.demo" },
    ],
    facturas: [
      factura("B0100018120", "2026-10-06", "2026-11-05", 12400),
      factura("B0100018640", "2026-10-29", "2026-11-28", 38750),
      factura("B0100018911", "2026-11-10", "2026-12-10", 22150),
    ],
  },
  santiago: {
    codigo: "C-00502",
    razon_social: "Repuestos y Accesorios Santiago, SRL",
    rnc: "1-30-77215-3",
    direccion: "Av. 27 de Febrero 301",
    correo: "compras@repsantiago.demo",
    tipo: "Mayorista B",
    lista: "Mayoreo 3",
    vendedor: "José Peralta",
    ruta_vendedor: "Ruta Santiago · viernes",
    piloto: true,
    lista_blanca: true,
    bloqueo_automatico: true,
    pide_sin_vendedor: true,
    estado: "bloqueado",
    usuarios: [
      { nombre: "Daniel Santos", rol: "Dueño", telefono: "809-555-0113", correo: "dueno@repsantiago.demo" },
      { nombre: "Ivelisse Gómez", rol: "Compradora", telefono: "829-555-0108", correo: "compras@repsantiago.demo" },
    ],
    facturas: [
      factura("B0100016980", "2026-09-08", "2026-10-08", 58300),
      factura("B0100017422", "2026-09-17", "2026-10-17", 96400),
      factura("B0100018105", "2026-10-05", "2026-11-04", 112600),
      factura("B0100018560", "2026-10-26", "2026-11-25", 87250),
    ],
  },
  kyp: {
    codigo: "C-00611",
    razon_social: "Repuestos KyP, EIRL",
    rnc: "1-32-05518-9",
    direccion: "Av. Duarte 214",
    correo: "compras@kyp.demo",
    tipo: "Mayorista A",
    lista: "Mayoreo 2",
    vendedor: "Miguel Reyes",
    ruta_vendedor: "Ruta Santo Domingo · lunes a jueves",
    piloto: true,
    lista_blanca: true,
    bloqueo_automatico: true,
    pide_sin_vendedor: true,
    estado: "activo",
    usuarios: [
      { nombre: "Karina Polanco", rol: "Dueño", telefono: "809-555-0120", correo: "dueno@kyp.demo" },
    ],
    facturas: [],
  },
};

const OTROS: Cliente[] = [
  {
    id: "el-cibao", codigo: "C-00288", nombre: "Auto Repuestos El Cibao", razon_social: "Auto Repuestos El Cibao, SRL",
    rnc: "1-30-55102-7", direccion: "Calle Duvergé 18", ciudad: "La Vega", telefono: "809-555-0199", correo: "", contacto: "Rafael Hidalgo", tipo: "Mayorista B", lista: "Mayoreo 3",
    vendedor: "José Peralta", ruta_vendedor: "Ruta La Vega · martes", pago: "credito", precios: "regla", limite: 150000, usado: 151200, plazo_dias: 30,
    bloqueada: true, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: true, estado: "bloqueado", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-09-12T10:40"), promedio_mes: 84200,
  },
  {
    id: "hermanos-pena", codigo: "C-00702", nombre: "Repuestos Hermanos Peña", razon_social: "Repuestos Hermanos Peña, SRL",
    rnc: "1-31-90377-4", direccion: "Av. Libertad 77", ciudad: "San Francisco de Macorís", telefono: "809-555-0156", correo: "", contacto: "Ernesto Peña", tipo: "Taller", lista: "Taller 1",
    vendedor: "Daniel Ferreras", ruta_vendedor: "Ruta Nordeste · miércoles", pago: "credito", precios: "regla", limite: 80000, usado: 31400, plazo_dias: 30,
    bloqueada: false, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: true, estado: "activo", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-11-14T11:05"), promedio_mes: 46900,
  },
  {
    id: "del-este", codigo: "C-00144", nombre: "Importadora Del Este", razon_social: "Importadora Del Este, SRL",
    rnc: "1-01-63390-2", direccion: "Av. Santa Rosa 140", ciudad: "La Romana", telefono: "809-555-0121", correo: "", contacto: "Altagracia Mejía", tipo: "Mayorista A", lista: "Mayoreo 2",
    vendedor: "Pedro Matos", ruta_vendedor: "Ruta Este · jueves", pago: "credito", precios: "regla", limite: 400000, usado: 212700, plazo_dias: 30,
    bloqueada: false, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: true, estado: "activo", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-11-18T15:20"), promedio_mes: 322700,
  },
  {
    id: "la-fe", codigo: "C-00351", nombre: "Repuestos La Fe", razon_social: "Repuestos La Fe, EIRL",
    rnc: "1-31-11843-6", direccion: "Av. Charles de Gaulle 9", ciudad: "Santo Domingo Este", telefono: "829-555-0134", correo: "", contacto: "Fe María Santana", tipo: "Mayorista B", lista: "Mayoreo 3",
    vendedor: "Rosa Jiménez", ruta_vendedor: "Ruta Santo Domingo · viernes", pago: "credito", precios: "regla", limite: 120000, usado: 18600, plazo_dias: 30,
    bloqueada: false, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: false, estado: "activo", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-10-02T09:30"), promedio_mes: 51300,
  },
  {
    id: "higuey", codigo: "C-00415", nombre: "Mundo Repuestos Higüey", razon_social: "Mundo Repuestos Higüey, SRL",
    rnc: "1-30-40021-8", direccion: "Calle Agustín Guerrero 31", ciudad: "Higüey", telefono: "809-555-0172", correo: "", contacto: "Domingo Cedeño", tipo: "Taller", lista: "Taller 1",
    vendedor: "Pedro Matos", ruta_vendedor: "Ruta Este · jueves", pago: "credito", precios: "regla", limite: 90000, usado: 9100, plazo_dias: 30,
    bloqueada: false, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: true, estado: "activo", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-10-09T13:15"), promedio_mes: 38900,
  },
  {
    id: "san-juan", codigo: "C-00528", nombre: "Repuestos San Juan", razon_social: "Repuestos San Juan, SRL",
    rnc: "1-31-27719-0", direccion: "Calle Independencia 52", ciudad: "San Juan de la Maguana", telefono: "809-555-0148", correo: "", contacto: "Leonel Ramírez", tipo: "Mayorista B", lista: "Mayoreo 3",
    vendedor: "Yunior Castillo", ruta_vendedor: "Ruta Sur · martes", pago: "credito", precios: "regla", limite: 100000, usado: 0, plazo_dias: 30,
    bloqueada: false, piloto: false, lista_blanca: false, bloqueo_automatico: true, pide_sin_vendedor: true, estado: "activo", usuarios: [], facturas: [],
    ultimo_pedido: enRD("2026-10-15T16:45"), promedio_mes: 29700,
  },
];

interface Plan {
  clave: string;
  tienda: string;
  canal: Canal;
  cuando: string;
  estado: EstadoPedido;
  lineas?: [string, number][];
  objetivo?: number;
  motivo?: MotivoEspera;
  nota?: string;
  en_cola?: boolean;
  intentos?: number;
  error?: string;
  rechazo?: string;
  vendedor?: boolean;
  descuento?: number;
}

const NO_GENERAR = new Set(["LC104454", "LC300248", "IM100503", "LC217989", "IM100580", "LC105131"]);
const POOL = catalogo.filter(
  (p) => p.foto && p.precio >= 150 && p.precio <= 9000 && p.ruta[0] !== "Productos genericos" && !NO_GENERAR.has(p.codigo),
);

const JUEGOS: { base: string; con: [string, number][] }[] = [
  { base: "IM000296", con: [["IM000053", 0.75], ["IM001457", 0.4]] },
  { base: "IM000314", con: [["IM002397", 0.7], ["LC211232", 0.55], ["IM001459", 0.3]] },
  { base: "LC208821", con: [["LC105677", 0.8], ["LC104429", 0.45]] },
  { base: "LC106866", con: [["IM001450", 0.75], ["IM003583", 0.4]] },
  { base: "IM000331", con: [["IM000338", 0.7], ["IM100234", 0.45]] },
  { base: "LC211022", con: [["IM100562", 0.8]] },
  { base: "LC105036", con: [["LC105667", 0.75]] },
  { base: "IM000333", con: [["IM000341", 0.7], ["IM100890", 0.45]] },
  { base: "LC100449", con: [["LC100493", 0.8]] },
];

function juegoDe(clave: string): string[] {
  if (!clave.startsWith("h-")) return [];
  const r = azar(semilla(`juego-${clave}`));
  if (r() >= 0.7) return [];
  const juego = JUEGOS[Math.floor(r() * JUEGOS.length)];
  return [juego.base, ...juego.con.filter(([, p]) => r() < p).map(([codigo]) => codigo)];
}

function lineasAzar(clave: string, objetivo: number): [string, number][] {
  const r = azar(semilla(`lineas-${clave}`));
  const juego = juegoDe(clave);
  const n = Math.max(3 + Math.floor(r() * 6), juego.length + 1);
  const usados = new Set<string>(juego);
  const porLinea = objetivo / n;
  const lineas: [string, number][] = juego.map((codigo) => [codigo, Math.min(Math.max(1, Math.round((porLinea / pieza(codigo).precio) * (0.6 + r() * 0.8))), 60)]);
  while (lineas.length < n) {
    const p = POOL[Math.floor(r() * POOL.length)];
    if (usados.has(p.codigo)) continue;
    usados.add(p.codigo);
    const cantidad = Math.max(1, Math.round((porLinea / p.precio) * (0.6 + r() * 0.8)));
    lineas.push([p.codigo, Math.min(cantidad, 60)]);
  }
  return lineas;
}

const HISTORIA: Plan[] = (() => {
  const planes: Plan[] = [];
  const perfiles: Record<string, { p: number; canales: [Canal, number][] }> = {
    rap: { p: 0.5, canales: [["app", 0.6], ["web", 0.25], ["whatsapp", 0.15]] },
    nortenos: { p: 0.4, canales: [["app", 0.5], ["web", 0.3], ["whatsapp", 0.2]] },
    santiago: { p: 0.32, canales: [["whatsapp", 0.6], ["app", 0.3], ["web", 0.1]] },
    kyp: { p: 0.38, canales: [["whatsapp", 0.5], ["app", 0.4], ["web", 0.1]] },
  };
  const inicio = new Date("2026-10-01T12:00:00-04:00").getTime();
  for (let d = 0; d < 48; d++) {
    const dia = new Date(inicio + d * 86_400_000);
    const fecha = dia.toISOString().slice(0, 10);
    for (const [tienda, perfil] of Object.entries(perfiles)) {
      if (tienda === "santiago" && fecha > "2026-11-16") continue;
      const r = azar(semilla(`historia-${tienda}-${fecha}`));
      const cuantos = r() < perfil.p ? (r() < 0.18 ? 2 : 1) : 0;
      for (let i = 0; i < cuantos; i++) {
        const fuera = r() < 0.38;
        const h = fuera ? [19, 20, 21, 22, 23, 0, 1, 2, 5, 6][Math.floor(r() * 10)] : 7 + Math.floor(r() * 12);
        const m = Math.floor(r() * 60);
        const fechaHora = h < 7 && fuera ? new Date(dia.getTime() + 86_400_000).toISOString().slice(0, 10) : fecha;
        let acumulado = 0;
        const t = r();
        const canal = perfil.canales.find(([, peso]) => (acumulado += peso) >= t)?.[0] ?? "app";
        const cuando = `${fechaHora}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
        if (cuando >= "2026-11-19T14:00") continue;
        planes.push({
          clave: `h-${tienda}-${fecha}-${i}`,
          tienda,
          canal,
          cuando,
          estado: r() < 0.04 ? "rechazado" : cuando >= "2026-11-18" ? "despachado" : "entregado",
          objetivo: 9000 + Math.floor(r() * 62000),
          rechazo: "Anulado en SAP: la tienda pidió cancelar",
        });
      }
    }
  }
  return planes;
})();

const HISTORIA_FIJA: Plan[] = [
  {
    clave: "kyp-todo-stock",
    tienda: "kyp",
    canal: "app",
    cuando: "2026-11-19T14:30",
    estado: "despachado",
    objetivo: 96000,
    nota: "Se llevó todo el stock de una pieza; lo aprobó gerencia. Pagó con tarjeta por Azul.",
  },
  { clave: "kyp-vie-pasado", tienda: "kyp", canal: "whatsapp", cuando: "2026-11-13T02:40", estado: "entregado", objetivo: 54000 },
  { clave: "rap-vie-pasado", tienda: "rap", canal: "app", cuando: "2026-11-13T08:20", estado: "entregado", objetivo: 88000, vendedor: true, descuento: 4 },
  { clave: "nortenos-vie-pasado", tienda: "nortenos", canal: "web", cuando: "2026-11-13T09:05", estado: "entregado", objetivo: 76000 },
  { clave: "santiago-vie-pasado", tienda: "santiago", canal: "app", cuando: "2026-11-13T09:50", estado: "entregado", objetivo: 61000, vendedor: true },
];

const NOCHE_Y_HOY: Plan[] = [
  { clave: "nortenos-limite", tienda: "nortenos", canal: "web", cuando: "2026-11-19T16:12", estado: "en_espera_de_credito", motivo: "sobre_limite",
    lineas: [["LC202962", 24], ["LC101437", 20], ["LC101307", 12], ["IM000292", 10], ["LC217989", 12], ["IM100561", 40]],
    nota: "Pedido de reposición de fin de mes. Ana Taváres confirma que pagan la B0100018120 hoy." },
  { clave: "kyp-1934", tienda: "kyp", canal: "app", cuando: "2026-11-19T19:34", estado: "aprobado", objetivo: 18000, nota: "Pagó con tarjeta por Azul." },
  { clave: "rap-2116", tienda: "rap", canal: "app", cuando: "2026-11-19T21:16", estado: "en_preparacion", objetivo: 30000 },
  { clave: "nortenos-2205", tienda: "nortenos", canal: "web", cuando: "2026-11-19T22:05", estado: "aprobado", objetivo: 21000 },
  { clave: "nortenos-error", tienda: "nortenos", canal: "whatsapp", cuando: "2026-11-19T23:41", estado: "recibido",
    lineas: [["LC104454", 30], ["IM100561", 12], ["LC211284", 10]], intentos: 3, error: "Error -10: artículo LC104454 inactivo en SAP" },
  { clave: "rap-noche", tienda: "rap", canal: "app", cuando: "2026-11-19T23:42", estado: "en_espera_de_credito", motivo: "sobre_limite",
    lineas: [["LC201115", 7], ["LC300248", 6], ["IM000290", 20], ["LC105131", 10], ["LC100368", 6], ["IM100551", 32]],
    nota: "Cliente paga los viernes; aprobar si abona la B0100017904." },
  { clave: "kyp-pago", tienda: "kyp", canal: "whatsapp", cuando: "2026-11-20T00:15", estado: "recibido", motivo: "pago_previo", objetivo: 52000 },
  { clave: "nortenos-0103", tienda: "nortenos", canal: "app", cuando: "2026-11-20T01:03", estado: "aprobado", objetivo: 15500 },
  { clave: "rap-0220", tienda: "rap", canal: "whatsapp", cuando: "2026-11-20T02:20", estado: "aprobado", objetivo: 7800 },
  { clave: "nortenos-0310", tienda: "nortenos", canal: "whatsapp", cuando: "2026-11-20T03:10", estado: "aprobado",
    lineas: [["IM100503", 2], ["IM000323", 8], ["LC101491", 10], ["IM100473", 12]] },
  { clave: "rap-0440", tienda: "rap", canal: "app", cuando: "2026-11-20T04:40", estado: "aprobado", objetivo: 3200 },
  { clave: "rap-cola", tienda: "rap", canal: "web", cuando: "2026-11-20T05:47", estado: "recibido", objetivo: 8000, en_cola: true, intentos: 2 },
  { clave: "nortenos-0630", tienda: "nortenos", canal: "app", cuando: "2026-11-20T06:30", estado: "aprobado", objetivo: 12500 },
  { clave: "kyp-0712", tienda: "kyp", canal: "web", cuando: "2026-11-20T07:12", estado: "aprobado", objetivo: 26000, nota: "Pagó con tarjeta por Azul." },
  { clave: "rap-0748", tienda: "rap", canal: "app", cuando: "2026-11-20T07:48", estado: "aprobado", objetivo: 31000, vendedor: true },
  { clave: "nortenos-0805", tienda: "nortenos", canal: "app", cuando: "2026-11-20T08:05", estado: "en_preparacion", objetivo: 46000, vendedor: true, descuento: 5 },
  { clave: "rap-0831", tienda: "rap", canal: "web", cuando: "2026-11-20T08:31", estado: "en_preparacion", objetivo: 38000 },
  { clave: "kyp-0852", tienda: "kyp", canal: "whatsapp", cuando: "2026-11-20T08:52", estado: "aprobado", objetivo: 24000, nota: "Pagó con tarjeta por Azul." },
  { clave: "nortenos-todo-stock", tienda: "nortenos", canal: "app", cuando: "2026-11-20T09:05", estado: "recibido", motivo: "todo_el_stock",
    lineas: [["IM100580", 24], ["LC211284", 16], ["IM100561", 20]] },
  { clave: "rap-0918", tienda: "rap", canal: "app", cuando: "2026-11-20T09:18", estado: "en_preparacion", objetivo: 52000, vendedor: true, descuento: 3 },
  { clave: "nortenos-0940", tienda: "nortenos", canal: "web", cuando: "2026-11-20T09:40", estado: "aprobado", objetivo: 37000 },
  { clave: "rap-0955", tienda: "rap", canal: "whatsapp", cuando: "2026-11-20T09:55", estado: "aprobado", objetivo: 22000 },
  { clave: "kyp-1006", tienda: "kyp", canal: "app", cuando: "2026-11-20T10:06", estado: "recibido", motivo: "pago_previo", objetivo: 19000, vendedor: true },
  { clave: "nortenos-1015", tienda: "nortenos", canal: "app", cuando: "2026-11-20T10:15", estado: "recibido", objetivo: 14000, vendedor: true, descuento: 8,
    nota: "Descuento por volumen que ofreció la vendedora en la visita." },
];

function aHoraHabil(iso: string) {
  const h = horaLocal(iso);
  if (h >= 7 && h < 19) return iso;
  const base = new Date(new Date(iso).getTime() - 4 * 3_600_000);
  if (h >= 19) base.setUTCDate(base.getUTCDate() + 1);
  base.setUTCHours(7, 5 + (base.getUTCMinutes() % 40), 0, 0);
  return new Date(base.getTime() + 4 * 3_600_000).toISOString();
}

function antesDeAhora(iso: string, recibido: string) {
  const tope = new Date(AHORA).getTime() - 3 * 60_000;
  const t = new Date(iso).getTime();
  if (t <= tope) return iso;
  return new Date(Math.max(new Date(recibido).getTime() + 60_000, tope)).toISOString();
}

function historial(estado: EstadoPedido, recibido: string, motivo: MotivoEspera | null) {
  const pasos: { estado: EstadoPedido; fecha: string }[] = [{ estado: "recibido", fecha: recibido }];
  if (estado === "recibido") return pasos;
  if (estado === "en_espera_de_credito") return [...pasos, { estado, fecha: recibido }];
  if (estado === "rechazado") return [...pasos, { estado, fecha: antesDeAhora(aHoraHabil(sumarMinutos(recibido, 35)), recibido) }];
  const aprobado = antesDeAhora(motivo ? aHoraHabil(sumarMinutos(recibido, 30)) : sumarMinutos(recibido, 1), recibido);
  pasos.push({ estado: "aprobado", fecha: aprobado });
  if (estado === "aprobado") return pasos;
  const preparacion = antesDeAhora(aHoraHabil(sumarMinutos(aprobado, 40)), aprobado);
  pasos.push({ estado: "en_preparacion", fecha: preparacion });
  if (estado === "en_preparacion") return pasos;
  const despachado = antesDeAhora(aHoraHabil(sumarMinutos(preparacion, 150)), preparacion);
  pasos.push({ estado: "despachado", fecha: despachado });
  if (estado === "despachado") return pasos;
  pasos.push({ estado: "entregado", fecha: antesDeAhora(aHoraHabil(sumarMinutos(despachado, 20 * 60)), despachado) });
  return pasos;
}

export function construirLineas(lineas: [string, number][]): LineaCarrito[] {
  return lineas.map(([codigo, cantidad]) => {
    const r = resumen(codigo);
    return {
      pieza: r,
      cantidad,
      subtotal: Math.round(r.precio * cantidad * 100) / 100,
      por_confirmar: r.existencia === "sin",
    };
  });
}

export function totales(lineas: LineaCarrito[], descuentoPct = 0) {
  const subtotal = Math.round(lineas.reduce((s, l) => s + l.subtotal, 0) * 100) / 100;
  const descuento = Math.round(subtotal * descuentoPct) / 100;
  const itbis = Math.round((subtotal - descuento) * ITBIS * 100) / 100;
  return { subtotal, descuento, itbis, total: Math.round((subtotal - descuento + itbis) * 100) / 100 };
}

export function descuentoVigente(p: Pick<PedidoBO, "descuento_pct" | "descuento_estado">) {
  return p.descuento_estado === "rechazado" ? 0 : (p.descuento_pct ?? 0);
}

function tomaDe(plan: Plan): { tomado: boolean; descuento: number | null } {
  if (!plan.clave.startsWith("h-")) return { tomado: Boolean(plan.vendedor), descuento: plan.descuento ?? null };
  const h = Number(plan.cuando.slice(11, 13));
  const r = azar(semilla(`toma-${plan.clave}`));
  if (plan.canal !== "app" || h < 7 || h >= 19 || r() >= 0.5) return { tomado: false, descuento: null };
  return { tomado: true, descuento: r() < 0.35 ? 2 + Math.floor(r() * 4) : null };
}

const NOMBRES_TIENDA: Record<string, string> = Object.fromEntries(tiendasJson.map((t) => [t.id, t.nombre]));

function construirPedidos() {
  const planes = [...HISTORIA, ...HISTORIA_FIJA, ...NOCHE_Y_HOY].sort((a, b) => a.cuando.localeCompare(b.cuando));
  const indiceHistoria = planes.findIndex((p) => p.clave === "rap-noche");
  let ov = 58102;
  let borrador = 4469;
  let numFactura = 17100;
  const claves: Record<string, string> = {};
  const vendedores = construirVendedores();
  const pedidos: PedidoBO[] = planes.map((plan, i) => {
    const id = `P-26-${10874 + (i - indiceHistoria)}`;
    claves[plan.clave] = id;
    const recibido = enRD(plan.cuando);
    const lineas = construirLineas(plan.lineas ?? lineasAzar(plan.clave, plan.objetivo ?? 20000));
    const toma = tomaDe(plan);
    const vendedor = toma.tomado ? vendedores.find((v) => v.nombre === PILOTO[plan.tienda]?.vendedor) : undefined;
    const descuento = vendedor ? toma.descuento : null;
    const { total } = totales(lineas, descuento ?? 0);
    const motivo = plan.motivo ?? null;
    const conOrden = ["aprobado", "en_preparacion", "despachado", "entregado"].includes(plan.estado);
    return {
      id,
      tienda: NOMBRES_TIENDA[plan.tienda],
      tienda_id: plan.tienda,
      canal: plan.canal,
      estado: plan.estado,
      recibido,
      fuera_de_horario: fueraDeHorario(recibido),
      almacen: "Duarte",
      lineas,
      total,
      orden_sap: conOrden ? String(ov++) : null,
      en_cola: Boolean(plan.en_cola),
      factura: plan.estado === "despachado" || plan.estado === "entregado" ? `B0100${numFactura++}` : null,
      historial: historial(plan.estado, recibido, motivo),
      motivo_espera: motivo,
      borrador_sap: plan.estado === "en_espera_de_credito" ? String(borrador++) : null,
      intentos_sap: plan.intentos ?? (conOrden ? 1 : 0),
      error_sap: plan.error ?? null,
      nota_interna: plan.nota ?? null,
      motivo_rechazo: plan.estado === "rechazado" ? (plan.rechazo ?? null) : null,
      tomado_por: vendedor?.nombre ?? null,
      descuento_pct: descuento,
      descuento_estado: vendedor && descuento ? (descuento > vendedor.tope_descuento_pct ? "por_aprobar" : "dentro") : null,
    };
  });
  return { pedidos: pedidos.reverse(), claves };
}

export const SEMILLA_PEDIDOS = construirPedidos();

function construirClientes(pedidos: PedidoBO[]): Cliente[] {
  const piloto = tiendasJson.filter((t) => t.id in PILOTO).map((t) => {
    const propios = pedidos.filter((p) => p.tienda_id === t.id && p.estado !== "rechazado");
    const ultimos30 = propios.filter((p) => diasEntre(p.recibido, AHORA) <= 30);
    return {
      id: t.id,
      nombre: t.nombre,
      ciudad: t.ciudad,
      telefono: telefonoConGuiones(t.telefono),
      contacto: PILOTO[t.id].usuarios[0]?.nombre ?? "",
      pago: t.limite > 0 ? "credito" : "contado",
      precios: "regla",
      limite: t.limite,
      usado: t.usado,
      plazo_dias: t.plazo_dias,
      bloqueada: t.bloqueada,
      ultimo_pedido: propios[0]?.recibido ?? null,
      promedio_mes: Math.round(ultimos30.reduce((s, p) => s + p.total, 0)),
      ...PILOTO[t.id],
    } satisfies Cliente;
  });
  return [...piloto, ...OTROS];
}

function construirSolicitudes(): Solicitud[] {
  return [
    {
      id: "SR-0392", tipo: "tienda_nueva", nombre: "Repuestos Moca", razon_social: "Repuestos Moca, EIRL", rnc: "1-32-90114-2",
      rnc_estado: "activo", contacto: "Héctor Almánzar", telefono: "829-555-0198", direccion: "C/ Independencia 45, Moca",
      canal: "whatsapp", verificado_por: "Código por WhatsApp", recibido: enRD("2026-11-20T03:12"), cliente_id: null, estado: "pendiente",
      sugerido: { tipo: "Mayorista B", lista: "Mayoreo 3", vendedor: "José Peralta", limite: 100000 },
    },
    {
      id: "SR-0391", tipo: "usuario_nuevo", nombre: "Repuestos Rap, SRL", razon_social: "Repuestos Rap, SRL", rnc: "1-31-48207-5",
      rnc_estado: "activo", contacto: "Joel Rodríguez", telefono: "809-555-0133", direccion: "Av. Estrella Sadhalá 112, Santiago",
      canal: "app", verificado_por: "Código por SMS", recibido: enRD("2026-11-19T23:18"), cliente_id: "rap", estado: "pendiente",
      sugerido: { tipo: "Mayorista A", lista: "Mayoreo 2", vendedor: "Luis Almonte", limite: 350000 },
    },
    {
      id: "SR-0389", tipo: "tienda_nueva", nombre: "Auto Piezas Bonao", razon_social: "Auto Piezas Bonao, SRL", rnc: "1-31-66501-3",
      rnc_estado: "no_encontrado", contacto: "Rafael Tejada", telefono: "809-555-0185", direccion: "Av. Duarte 90, Bonao",
      canal: "web", verificado_por: "Código por SMS", recibido: enRD("2026-11-16T15:40"), cliente_id: null, estado: "pendiente",
      sugerido: { tipo: "Taller", lista: "Taller 1", vendedor: "Rosa Jiménez", limite: 60000 },
    },
  ];
}

function devolucion(
  id: string, tienda: string, codigo: string, cantidad: number, cantidadFacturada: number, factura: string, fechaFactura: string,
  motivo: string, comentario: string, recibida: string, estado: DevolucionBO["estado"], conFoto: boolean,
): DevolucionBO {
  const p = pieza(codigo);
  return {
    id, factura, codigo, cantidad, motivo, estado, nota_credito: null, fotos_pedidas: false, motivo_rechazo: null, tienda_id: tienda, recibida: enRD(recibida),
    fecha_factura: fechaFactura, nombre_pieza: nombreCorto(p), precio: p.precio, cantidad_facturada: cantidadFacturada,
    comentario, foto: conFoto ? resumen(codigo).foto : null,
  };
}

function construirDevoluciones(): DevolucionBO[] {
  return [
    devolucion("D-00112", "rap", "IM000290", 2, 20, "B0100018702", "2026-11-01", "Pieza equivocada",
      "Pedí las SP1142 para un Lancer 1.3 y dos juegos vinieron con otra referencia.", "2026-11-20T08:12", "en_revision", true),
    devolucion("D-00111", "kyp", "LC201115", 1, 4, "B0100018870", "2026-11-09", "Llegó dañada",
      "El vástago llegó doblado; la caja estaba golpeada.", "2026-11-19T15:30", "recibida", true),
    devolucion("D-00110", "santiago", "IM100551", 6, 12, "B0100018105", "2026-10-05", "No compatible",
      "No le sirve al Tucson 2.0 del cliente.", "2026-11-16T10:05", "en_revision", false),
    devolucion("D-00109", "nortenos", "LC105131", 2, 10, "B0100018640", "2026-10-29", "Defecto de fábrica",
      "Una correa vino con los dientes cuarteados.", "2026-11-16T16:45", "recibida", true),
    devolucion("D-00108", "rap", "LC100368", 1, 6, "B0100018955", "2026-11-12", "No la necesitó",
      "El cliente final canceló la reparación.", "2026-11-17T11:20", "recibida", false),
  ];
}

function construirPagos(pedidos: PedidoBO[], claves: Record<string, string>): PagoBO[] {
  const kyp = pedidos.find((p) => p.id === claves["kyp-pago"])!;
  return [
    {
      id: "PG-00094", metodo: "transferencia", monto: 104800, estado: "por_validar", pagina_de_pago: null,
      facturas: ["B0100017904", "B0100018231"], tienda_id: "rap", banco: "Banreservas", forma: "Transferencia",
      referencia: "TRF-20261120-55318", enviado_por: "Ramón Rodríguez", canal: "app", recibido: enRD("2026-11-20T09:14"),
      cuenta_origen: "***4471", pedido: null, motivo_rechazo: null,
      aplicar: [
        { factura: "B0100017904", dias: 58, saldo: 41320, aplicar: 41320 },
        { factura: "B0100018231", dias: 41, saldo: 63480, aplicar: 63480 },
      ],
    },
    {
      id: "PG-00093", metodo: "transferencia", monto: kyp.total, estado: "por_validar", pagina_de_pago: null, facturas: [],
      tienda_id: "kyp", banco: "Banco Popular", forma: "Transferencia", referencia: "TRF-20261120-48102",
      enviado_por: "Karina Polanco", canal: "whatsapp", recibido: enRD("2026-11-20T08:02"), cuenta_origen: "***2290",
      pedido: kyp.id, motivo_rechazo: null, aplicar: [],
    },
    {
      id: "PG-00092", metodo: "transferencia", monto: 12400, estado: "por_validar", pagina_de_pago: null, facturas: ["B0100018120"],
      tienda_id: "nortenos", banco: "BHD", forma: "Transferencia", referencia: "TRF-20261119-30977", enviado_por: "Félix Norberto",
      canal: "web", recibido: enRD("2026-11-19T17:40"), cuenta_origen: "***0815", pedido: null, motivo_rechazo: null,
      aplicar: [{ factura: "B0100018120", dias: 45, saldo: 12400, aplicar: 12400 }],
    },
    {
      id: "PG-00091", metodo: "transferencia", monto: 9850, estado: "por_validar", pagina_de_pago: null, facturas: ["B0100016980"],
      tienda_id: "santiago", banco: "Banreservas", forma: "Depósito", referencia: "DEP-20261119-11406", enviado_por: "Ivelisse Gómez",
      canal: "app", recibido: enRD("2026-11-19T15:15"), cuenta_origen: "Depósito en ventanilla", pedido: null, motivo_rechazo: null,
      aplicar: [{ factura: "B0100016980", dias: 73, saldo: 58300, aplicar: 9850 }],
    },
  ];
}

function regla(
  clave: string, grupo: ReglaBO["grupo"], nombre: string, descripcion: string, etiquetas: Record<string, string>,
  por_defecto: string, dias: number | null = null, extra: Pick<ReglaBO, "ayudas" | "numero"> = {},
): ReglaBO {
  return { clave, grupo, nombre, descripcion, opciones: Object.keys(etiquetas), etiquetas, valor: por_defecto, por_defecto, dias, ...extra };
}

const ACTIVA = { on: "Activada", off: "Desactivada" };

export function construirReglas(): ReglaBO[] {
  return [
    regla("listas_de_precios", "venta", "Listas de precios", "Precio según el tipo de cliente (Mayorista A, B o Taller) o un precio único para todos.", { por_tipo: "Por tipo", unica: "Precio único" }, "por_tipo"),
    regla("todo_el_stock", "venta", "Pedido que se lleva todo el stock", "Cuando un pedido deja en cero la existencia de una pieza en la Duarte.", { vender_todo: "Vender todo", aprobacion_gerente: "Aprobación del gerente" }, "aprobacion_gerente"),
    regla("comision", "venta", "Comisión del pedido", "A quién se le paga la comisión de los pedidos que entran solos.", { asignado: "Vendedor asignado", planta: "Vendedor de planta" }, "asignado"),
    regla("sin_existencia", "venta", "Aceptar piezas sin existencia como «por confirmar»", "La línea entra y el almacén la confirma o la anula al día siguiente.", ACTIVA, "on"),
    regla("sobre_limite", "venta", "Pedido sobre el límite", "Qué pasa cuando el pedido pasa el crédito disponible.", { en_espera: "En espera", bloquear: "Bloquear" }, "en_espera"),
    regla("bloqueo_por_atraso", "venta", "Bloqueo por atraso", "Bloquea pedidos nuevos a crédito si la tienda tiene facturas con más días de los indicados.", ACTIVA, "on", 60,
      { numero: { etiqueta: "Días", unidad: "días", minimo: 30, maximo: 120, por_defecto: 60 } }),
    regla("alta_de_clientes", "venta", "Alta de clientes", "Si una tienda nueva queda activa sola o pasa por revisión interna.", { automatica: "Automática", con_aprobacion: "Con aprobación" }, "con_aprobacion"),
    regla("despacho", "venta", "Despacho", "Dónde se arma el pedido cuando las piezas están en varios almacenes.", { consolidado: "Consolidado en la Duarte", transferencia: "Transferencia" }, "consolidado"),
    regla("precios_visibles", "venta", "Precios en la app y el portal", "Quién ve los precios del catálogo. Cada cliente puede tener su propio valor en su ficha.",
      { registrados: "Solo clientes registrados", publico: "Públicos", ocultos: "Ocultos" }, "registrados", null,
      { ayudas: {
        registrados: "Hay que iniciar sesión para ver precios; quien no ha entrado ve el catálogo sin ellos.",
        publico: "Cualquiera ve los precios, sin iniciar sesión.",
        ocultos: "Se puede buscar pero no se ven precios, ni con la sesión iniciada.",
      } }),
    regla("productos_relacionados", "venta", "Productos relacionados", "«Se pide junto con» sale del historial de pedidos: una pieza se relaciona con otra si aparece en al menos ese porcentaje de sus pedidos, con un mínimo de 2 pedidos en común.",
      ACTIVA, "on", UMBRAL_RELACIONADOS, { numero: { etiqueta: "Umbral", unidad: "%", minimo: 10, maximo: 100, por_defecto: UMBRAL_RELACIONADOS } }),
    regla("pasarela_azul", "pagos", "Tarjeta · pasarela Azul", "Visa y Mastercard desde la app y el portal, por la página de pago de Azul.", ACTIVA, "on"),
    regla("pasarela_cardnet", "pagos", "Segunda pasarela · CardNet", "Respaldo si Azul no responde. Requiere contrato y credenciales.", ACTIVA, "off"),
    regla("transferencias", "pagos", "Aceptar transferencias con comprobante", "La tienda sube la foto y crédito la valida antes de aplicarla en SAP.", ACTIVA, "on"),
    regla("canal_app", "canales", "App móvil", "Pedidos desde la app de LCDC Autopartes.", ACTIVA, "on"),
    regla("canal_web", "canales", "Portal web", "Pedidos desde el portal mayorista.", ACTIVA, "on"),
    regla("canal_whatsapp", "canales", "WhatsApp", "Bot de preguntas y botones, sin IA.", ACTIVA, "on"),
    regla("modo_piloto", "piloto", "Modo piloto", "Quién puede pedir por los canales nuevos.", { lista_blanca: "Solo lista blanca", todos: "Todos" }, "lista_blanca"),
    regla("sugerencias", "piloto", "Sugerencias y compras frecuentes", "Muestra «Comprar de nuevo» y «Tus compras frecuentes».", ACTIVA, "on"),
  ];
}

function construirUsuarios(): UsuarioBO[] {
  return [
    { id: "u1", nombre: "Carolina Peña", correo: "gerencia@lcdc.demo", detalle: null, rol: "lcdc-gerencia", ultimo_acceso: enRD("2026-11-20T10:20"), dos_pasos: true, estado: "activo" },
    { id: "u2", nombre: "Wilson Batista", correo: "credito@lcdc.demo", detalle: null, rol: "lcdc-credito", ultimo_acceso: enRD("2026-11-20T07:05"), dos_pasos: true, estado: "activo" },
    { id: "u3", nombre: "Marleny Cruz", correo: "ventas@lcdc.demo", detalle: null, rol: "lcdc-ventas", ultimo_acceso: enRD("2026-11-20T08:41"), dos_pasos: true, estado: "activo" },
    { id: "u4", nombre: "Julio Abreu", correo: "almacen@lcdc.demo", detalle: null, rol: "lcdc-almacen", ultimo_acceso: enRD("2026-11-20T08:20"), dos_pasos: false, estado: "activo" },
    { id: "u5", nombre: "Luis Almonte", correo: "lalmonte@lcdc.demo", detalle: "Vendedor de calle · Santiago", rol: "lcdc-ventas", ultimo_acceso: enRD("2026-11-19T17:52"), dos_pasos: true, estado: "activo" },
    { id: "u6", nombre: "Ana Taváres", correo: "atavares@lcdc.demo", detalle: "Vendedora de calle · Santiago", rol: "lcdc-ventas", ultimo_acceso: enRD("2026-11-19T16:10"), dos_pasos: true, estado: "activo" },
    { id: "u7", nombre: "Soporte Ampirics", correo: "admin@ampirics.demo", detalle: null, rol: "ampirics-admin", ultimo_acceso: enRD("2026-11-20T06:02"), dos_pasos: true, estado: "activo" },
  ];
}

function construirBitacora(pedidos: PedidoBO[]): { eventos: EventoSAP[]; registro: LineaRegistro[] } {
  const desde = enRD("2026-11-19T19:00");
  const recientes = pedidos.filter((p) => p.recibido >= desde && p.motivo_espera !== "pago_previo" && p.motivo_espera !== "todo_el_stock");
  const eventos: EventoSAP[] = recientes.map((p, i) => {
    const fecha = new Date(new Date(p.recibido).getTime() + (1200 + ((i * 7919) % 7000))).toISOString();
    const porConfirmar = p.lineas.filter((l) => l.por_confirmar).length;
    if (p.error_sap) {
      return { id: `e-${p.id}`, fecha, pedido: p.id, operacion: "Crear orden de venta", documento: null, intentos: p.intentos_sap, maximo: 5, resultado: "error", detalle: p.error_sap };
    }
    if (p.en_cola) {
      return { id: `e-${p.id}`, fecha, pedido: p.id, operacion: "Crear orden de venta", documento: null, intentos: p.intentos_sap, maximo: 5, resultado: "en_cola", detalle: "En cola · SAP tardó más de 30 s, reintento en 60 s" };
    }
    if (p.borrador_sap) {
      return { id: `e-${p.id}`, fecha, pedido: p.id, operacion: "Crear borrador (sobre límite)", documento: `Borrador ${p.borrador_sap}`, intentos: 1, maximo: 5, resultado: "ok", detalle: "OK · en espera de aprobación" };
    }
    return {
      id: `e-${p.id}`, fecha, pedido: p.id, operacion: "Crear orden de venta", documento: p.orden_sap ? `OV ${p.orden_sap}` : null, intentos: 1, maximo: 5,
      resultado: "ok", detalle: porConfirmar ? `OK · ${porConfirmar} línea${porConfirmar > 1 ? "s" : ""} por confirmar` : "OK",
    };
  });
  const cola = pedidos.find((p) => p.en_cola);
  const error = pedidos.find((p) => p.error_sap);
  const registro: LineaRegistro[] = [
    ...(cola ? [{ id: "r1", fecha: enRD("2026-11-20T10:21"), nivel: "WARN" as const, texto: `POST /sap/orders ${cola.id} → tiempo de espera de 30 s (DI API ocupada) · reintento ${cola.intentos_sap}/5 en 60 s` }] : []),
    { id: "r2", fecha: enRD("2026-11-20T10:20"), nivel: "INFO", texto: "Cola: 1 pedido pendiente · SAP responde en 8.2 s" },
    ...(error ? [{ id: "r3", fecha: enRD("2026-11-19T23:41"), nivel: "ERROR" as const, texto: `POST /sap/orders ${error.id} → ${error.error_sap}` }] : []),
    { id: "r4", fecha: enRD("2026-11-20T07:00"), nivel: "INFO", texto: "Sincronización de catálogo: 641 artículos, 3 almacenes, 0 cambios de precio" },
  ];
  return { eventos, registro };
}

function construirDemanda(): DemandaBO[] {
  const fila = (
    id: string, descripcion: string, motivo: DemandaBO["motivo"], veces: number, antes: number, tiendas: string[], ultima: string,
    unidades: number, marca: string | null = null, codigo: string | null = null,
  ): DemandaBO => ({
    id, descripcion, motivo, veces, antes, tiendas: tiendas.length, tiendas_nombres: tiendas, ultima: enRD(ultima), unidades, marca, codigo,
    en_catalogo: codigo !== null, propuesta: null,
  });
  return [
    fila("d1", "Bomba de agua Ford Ranger 2.2", "no_vendemos", 9, 4, ["Repuestos Rap", "Repuestos KyP", "Repuestos Norteños", "Rep. y Acc. Santiago"], "2026-11-20T02:14", 11, "Ford"),
    fila("d2", "Kit de embrague Kia Picanto 2020", "no_vendemos", 7, 3, ["Repuestos KyP", "Rep. y Acc. Santiago", "Repuestos Rap"], "2026-11-19T20:40", 7, "Kia"),
    fila("d3", `${nombreCorto(pieza("LC300248"))} · Santa Fe 3.5`, "sin_existencia", 6, 2, ["Repuestos Rap", "Repuestos Norteños"], "2026-11-19T23:42", 9, null, "LC300248"),
    fila("d4", "Junta de tapa de válvula Lancer 2005", "no_en_catalogo", 6, 4, ["Repuestos Rap", "Repuestos Norteños", "Repuestos KyP"], "2026-11-16T09:12", 6),
    fila("d5", "Sensor ABS delantero Tucson 2016", "no_en_catalogo", 5, 1, ["Repuestos Rap", "Repuestos KyP"], "2026-11-16T18:30", 5),
    fila("d6", `${nombreCorto(pieza("IM100503"))} · Galant 2004`, "sin_existencia", 4, 4, ["Repuestos Norteños", "Repuestos KyP"], "2026-11-20T03:10", 6, null, "IM100503"),
    fila("d7", "Correa de tiempo Kia Sportage 2019", "no_vendemos", 4, 6, ["Repuestos KyP"], "2026-11-13T22:05", 4, "Kia"),
    fila("d8", "Filtro de aceite Toyota Hilux", "no_vendemos", 3, 3, ["Rep. y Acc. Santiago"], "2026-11-12T10:30", 24, "Toyota"),
    fila("d9", `${nombreCorto(pieza("LC217989"))} · L200 1987-1996`, "sin_existencia", 3, 1, ["Repuestos Norteños", "Repuestos Rap"], "2026-11-19T16:12", 14, null, "LC217989"),
  ];
}

export interface DatosDemo {
  ahora: string;
  pedidos: PedidoBO[];
  clientes: Cliente[];
  solicitudes: Solicitud[];
  devoluciones: DevolucionBO[];
  pagos: PagoBO[];
  reglas: ReglaBO[];
  usuarios: UsuarioBO[];
  vendedores: Vendedor[];
  eventos: EventoSAP[];
  registro: LineaRegistro[];
  demanda: DemandaBO[];
  sap: { estado: EstadoSAP; respuesta_s: number; desde: string | null };
  transferencias: ConfigTransferencias;
  relacionados: Relacionados;
  claves: Record<string, string>;
}

export function datosIniciales(): DatosDemo {
  const { pedidos, claves } = SEMILLA_PEDIDOS;
  const { eventos, registro } = construirBitacora(pedidos);
  return {
    ahora: AHORA,
    pedidos,
    clientes: construirClientes(pedidos),
    solicitudes: construirSolicitudes(),
    devoluciones: construirDevoluciones(),
    pagos: construirPagos(pedidos, claves),
    reglas: construirReglas(),
    usuarios: construirUsuarios(),
    vendedores: construirVendedores(),
    eventos,
    registro,
    demanda: construirDemanda(),
    sap: { estado: "lento", respuesta_s: 8.2, desde: enRD("2026-11-20T10:18") },
    transferencias: { banco: "Banco Popular Dominicano", tipo: "Cuenta corriente", numero: "812-345678-9", titular: "La Casa del Colt, SRL" },
    relacionados: calcularRelacionados(pedidos.filter((p) => p.recibido < SINCRONIZACION), UMBRAL_RELACIONADOS, SINCRONIZACION),
    claves,
  };
}

export function stockDuarte(codigo: string) {
  return enDuarte(codigo);
}

export function existenciaDe(codigo: string) {
  return existencia(codigo);
}

export const LISTAS = ["Mayoreo 2", "Mayoreo 3", "Taller 1"];
export const TIPOS = ["Mayorista A", "Mayorista B", "Taller"] as const;
