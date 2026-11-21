// Fuente local: la misma forma del contrato, armada en el navegador con el catálogo real,
// datos/tiendas.json y datos/cuentas.json. Sirve para trabajar sin Docker (npm run dev:local).
// Sigue las reglas de servicios/api: precios con sesión, crédito y facturas solo para el dueño,
// pedido sobre el disponible queda en espera, bloqueo por facturas de más de 60 días.
import cuentas from "./generado/cuentas.json";
import tiendas from "./generado/tiendas.json";
import { ErrorApi, leerToken, type Fuente } from "@/lib/api";
import type {
  Carrito,
  Credito,
  Devolucion,
  EstadoPedido,
  Factura,
  LineaCarrito,
  Pago,
  Pedido,
  PiezaDetalle,
  PiezaResumen,
  RespuestaAsistente,
  Rol,
  Sesion,
} from "@/lib/contrato";

interface PiezaCatalogo {
  codigo: string;
  nombre: string;
  marca: string;
  referencia: string;
  precio: number;
  categoria: string;
  fotos: string[];
  veh_marca?: string;
  veh_modelo?: string;
  anio_desde?: number;
  anio_hasta?: number;
  motor?: string;
}

const FOTOS_URL = process.env.NEXT_PUBLIC_FOTOS_URL ?? "http://localhost:4180";
const ITBIS = 0.18;
const POCAS = 5;
const POR_PAGINA = 20;
const ALMACENES = ["Duarte", "Santiago"];

const CATEGORIAS: Record<string, [string, string]> = {
  filtros: ["Filtros", "cat-filtro"],
  enfriamiento: ["Enfriamiento", "cat-enfriamiento"],
  aceites: ["Aceites y químicos", "cat-aceite"],
  baterias: ["Baterías", "cat-bateria"],
  encendido: ["Bujías y encendido", "cat-bujia"],
  amortiguadores: ["Amortiguadores", "cat-amortiguador"],
  frenos: ["Frenos", "cat-frenos"],
  correas: ["Correas y distribución", "cat-correa"],
  electrico: ["Eléctrico", "cat-electrico"],
  carroceria: ["Escobillas y carrocería", "cat-carroceria"],
  suspension: ["Suspensión", "cat-suspension"],
  motor: ["Motor y transmisión", "cat-motor"],
};

// Generador con semilla fija por texto: siempre los mismos números.
function azar(semilla: string) {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const entre = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

function existenciasIniciales(codigo: string): Record<string, number> {
  const r = azar(codigo);
  const tirada = r();
  if (tirada < 0.1) return { Duarte: 0, Santiago: 0 };
  if (tirada < 0.3) return { Duarte: entre(r, 1, 4), Santiago: entre(r, 0, 1) };
  return { Duarte: entre(r, 6, 40), Santiago: entre(r, 0, 15) };
}

let catalogo: PiezaCatalogo[] | null = null;
async function piezasCatalogo() {
  catalogo ??= (await import("./generado/catalogo.json")).default as PiezaCatalogo[];
  return catalogo;
}

// ---------- Estado que cambia (carrito, pedidos, pagos) en el navegador ----------

interface Estado {
  carritos: Record<string, Record<string, number>>;
  pedidos: Pedido[];
  pagos: Pago[];
  devoluciones: Devolucion[];
  pagado: Record<string, number>;
  descontado: Record<string, number>;
  siguientePedido: number;
}

const CLAVE_ESTADO = "lcdc-web-local-v1";
let memoria: Estado | null = null;

function leerEstado(): Estado {
  if (memoria) return memoria;
  try {
    const guardado = localStorage.getItem(CLAVE_ESTADO);
    if (guardado) memoria = JSON.parse(guardado) as Estado;
  } catch {
    // Sin almacenamiento: el estado vive en memoria.
  }
  memoria ??= { carritos: {}, pedidos: [], pagos: [], devoluciones: [], pagado: {}, descontado: {}, siguientePedido: 10900 };
  return memoria;
}

function guardar() {
  try {
    localStorage.setItem(CLAVE_ESTADO, JSON.stringify(memoria));
  } catch {
    // Igual queda en memoria.
  }
}

const esperar = () => new Promise((r) => setTimeout(r, 180 + Math.random() * 220));

function usuarioActual() {
  const token = leerToken();
  const usuario = token?.startsWith("local:") ? token.slice(6) : null;
  const cuenta = cuentas.cuentas.find((c) => c.usuario === usuario);
  if (!cuenta) throw new ErrorApi(401, "Tu sesión terminó. Entra de nuevo.");
  return cuenta as { usuario: string; rol: Rol; tienda?: string };
}

function tiendaActual() {
  const u = usuarioActual();
  const tienda = tiendas.find((t) => t.id === u.tienda);
  if (!tienda) throw new ErrorApi(403, "Tu usuario no tiene acceso a esto.");
  return { u, tienda };
}

function soloDueno() {
  const r = tiendaActual();
  if (r.u.rol !== "tienda-dueno") throw new ErrorApi(403, "Tu usuario no tiene acceso a esto.");
  return r;
}

// ---------- Piezas ----------

function cantidadTotal(codigo: string) {
  const inicial = existenciasIniciales(codigo);
  return Math.max(0, inicial.Duarte + inicial.Santiago - (leerEstado().descontado[codigo] ?? 0));
}

function nivel(n: number) {
  return n <= 0 ? "sin" : n <= POCAS ? "pocas" : "disponible";
}

function foto(archivo: string) {
  return `${FOTOS_URL}/productos/${archivo}`;
}

function resumen(p: PiezaCatalogo): PiezaResumen {
  return {
    codigo: p.codigo,
    nombre: p.nombre,
    marca: p.marca,
    referencia: p.referencia,
    precio: p.precio,
    existencia: nivel(cantidadTotal(p.codigo)),
    foto: p.fotos[0] ? foto(p.fotos[0]) : null,
  };
}

async function buscarPieza(codigo: string) {
  return (await piezasCatalogo()).find((p) => p.codigo.toLowerCase() === codigo.trim().toLowerCase());
}

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ---------- Crédito y facturas ----------

const hoy = () => new Date();
const isoFecha = (d: Date) => d.toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(hoy().getTime() - n * 86_400_000);

function facturasDe(tiendaId: string): Factura[] {
  const tienda = tiendas.find((t) => t.id === tiendaId)!;
  const r = azar(tiendaId);
  const salida: Factura[] = [];
  let numero = 45100 + tiendas.findIndex((t) => t.id === tiendaId) * 10;
  const nueva = (tipo: Factura["tipo"], dias: number, monto: number, saldo: number): Factura => {
    numero += 1;
    const fecha = diasAtras(dias);
    const vence = new Date(fecha.getTime() + Math.max(tienda.plazo_dias, 0) * 86_400_000);
    return {
      numero: `${tipo === "factura" ? "F" : "NC"}-${String(numero).padStart(7, "0")}`,
      tipo,
      fecha: isoFecha(fecha),
      vence: isoFecha(vence),
      monto,
      saldo,
      estado: "pendiente",
      pdf: null,
    };
  };
  if (tienda.usado > 0) {
    const pesos = [0, 1, 2, 3].map(() => 0.5 + r());
    const suma = pesos.reduce((a, b) => a + b, 0);
    const montos = pesos.slice(0, 3).map((p) => Math.round((tienda.usado * p * 100) / suma) / 100);
    montos.push(Math.round((tienda.usado - montos.reduce((a, b) => a + b, 0)) * 100) / 100);
    montos.forEach((m, i) => salida.push(nueva("factura", tienda.bloqueada && i === 0 ? 75 : entre(r, 2, 25), m, m)));
  }
  for (let i = 0; i < 2; i++) {
    const m = entre(r, 8000, 60000);
    salida.push(nueva("factura", entre(r, 35, 90), m, 0));
  }
  salida.push(nueva("nota_credito", entre(r, 10, 40), entre(r, 800, 4000), 0));

  const pagado = leerEstado().pagado;
  return salida
    .map((f) => {
      const saldo = pagado[f.numero] !== undefined ? 0 : f.saldo;
      const vencida = saldo > 0 && new Date(`${f.vence}T23:59:59`) < hoy();
      const estado: Factura["estado"] = saldo === 0 ? "pagada" : vencida ? "vencida" : "pendiente";
      return { ...f, saldo, estado };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function abiertos(tiendaNombre: string) {
  return leerEstado().pedidos.filter(
    (p) => p.tienda === tiendaNombre && !p.factura && !["rechazado", "en_espera_de_credito", "entregado"].includes(p.estado),
  );
}

function creditoDe(tiendaId: string): Credito {
  const tienda = tiendas.find((t) => t.id === tiendaId)!;
  const facturas = facturasDe(tiendaId);
  const saldo = facturas.reduce((a, f) => a + f.saldo, 0);
  const usado = saldo + abiertos(tienda.nombre).reduce((a, p) => a + p.total, 0);
  const viejas = facturas.filter((f) => f.saldo > 0 && (hoy().getTime() - new Date(f.fecha).getTime()) / 86_400_000 > 60);
  return {
    limite: tienda.limite,
    usado: Math.round(usado * 100) / 100,
    disponible: Math.round((tienda.limite - usado) * 100) / 100,
    plazo_dias: tienda.plazo_dias,
    bloqueada: viejas.length > 0,
    facturas_vencidas: facturas.filter((f) => f.estado === "vencida").length,
  };
}

// ---------- Carrito ----------

async function armarCarrito(tiendaId: string): Promise<Carrito> {
  const lineasGuardadas = leerEstado().carritos[tiendaId] ?? {};
  const lineas: LineaCarrito[] = [];
  for (const [codigo, cantidad] of Object.entries(lineasGuardadas)) {
    const p = await buscarPieza(codigo);
    if (!p) continue;
    lineas.push({ pieza: resumen(p), cantidad, subtotal: p.precio * cantidad, por_confirmar: cantidadTotal(codigo) < cantidad });
  }
  const subtotal = lineas.reduce((a, l) => a + l.subtotal, 0);
  const itbis = Math.round(subtotal * ITBIS * 100) / 100;
  const total = Math.round((subtotal + itbis) * 100) / 100;
  const tienda = tiendas.find((t) => t.id === tiendaId)!;
  const pasa = tienda.limite > 0 ? Math.max(0, Math.round((total - creditoDe(tiendaId).disponible) * 100) / 100) : 0;
  return { lineas, subtotal, itbis, total, pasa_del_disponible_por: pasa };
}

// ---------- Pedidos de ejemplo (siempre los mismos) ----------

function fueraDeHorario(d: Date) {
  const h = (d.getUTCHours() + 20) % 24;
  return d.getUTCDay() === 0 || h < 8 || h >= 18;
}

async function pedidosDeEjemplo(tiendaId: string, tiendaNombre: string): Promise<Pedido[]> {
  const piezas = await piezasCatalogo();
  const r = azar(`pedidos-${tiendaId}`);
  const plantillas: { dias: number; hora: number; canal: Pedido["canal"]; estado: EstadoPedido }[] = [
    { dias: 1, hora: 23, canal: "app", estado: "en_preparacion" },
    { dias: 4, hora: 3, canal: "whatsapp", estado: "despachado" },
    { dias: 13, hora: 10, canal: "web", estado: "entregado" },
  ];
  const facturasPagadas = facturasDe(tiendaId).filter((f) => f.tipo === "factura" && f.saldo === 0);
  return plantillas.map((pl, i) => {
    const lineas: LineaCarrito[] = [];
    const n = entre(r, 3, 6);
    for (let k = 0; k < n; k++) {
      const p = piezas[entre(r, 0, piezas.length - 1)];
      if (lineas.some((l) => l.pieza.codigo === p.codigo)) continue;
      const cantidad = entre(r, 1, 8);
      lineas.push({ pieza: resumen(p), cantidad, subtotal: p.precio * cantidad, por_confirmar: false });
    }
    const subtotal = lineas.reduce((a, l) => a + l.subtotal, 0);
    const recibido = new Date(diasAtras(pl.dias).setUTCHours((pl.hora + 4) % 24, 40 + i, 0, 0));
    const orden: EstadoPedido[] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];
    const historial = orden.slice(0, orden.indexOf(pl.estado) + 1).map((estado, j) => ({
      estado,
      fecha: new Date(recibido.getTime() + j * (j === 1 ? 7.5 : 4) * 3_600_000).toISOString(),
    }));
    return {
      id: `P-26-${10820 + i * 17 + tiendas.findIndex((t) => t.id === tiendaId) * 3}`,
      tienda: tiendaNombre,
      canal: pl.canal,
      estado: pl.estado,
      recibido: recibido.toISOString(),
      fuera_de_horario: fueraDeHorario(recibido),
      almacen: "Duarte",
      lineas,
      total: Math.round(subtotal * (1 + ITBIS) * 100) / 100,
      orden_sap: String(500180 + i * 11),
      en_cola: false,
      factura: pl.estado === "en_preparacion" ? null : (facturasPagadas[i - 1]?.numero ?? null),
      historial,
    };
  });
}

async function todosLosPedidos(tiendaId: string, tiendaNombre: string) {
  const propios = leerEstado().pedidos.filter((p) => p.tienda === tiendaNombre);
  return [...propios, ...(await pedidosDeEjemplo(tiendaId, tiendaNombre))].sort((a, b) => b.recibido.localeCompare(a.recibido));
}

// ---------- Fuente ----------

export const fuenteLocal: Fuente = {
  async entrar(usuario, clave) {
    await esperar();
    const cuenta = cuentas.cuentas.find((c) => c.usuario === usuario.trim().toLowerCase());
    if (!cuenta || clave !== cuentas.clave_demo) throw new ErrorApi(401, "Usuario o clave incorrectos.");
    const tienda = tiendas.find((t) => t.id === (cuenta as { tienda?: string }).tienda);
    const sesion: Sesion = {
      token: `local:${cuenta.usuario}`,
      usuario: cuenta.usuario,
      rol: cuenta.rol as Rol,
      tienda: tienda ? { id: tienda.id, nombre: tienda.nombre } : null,
    };
    return sesion;
  },

  async categorias() {
    const usadas = new Set((await piezasCatalogo()).map((p) => p.categoria));
    return Object.entries(CATEGORIAS)
      .filter(([id]) => usadas.has(id))
      .map(([id, [nombre, icono]]) => ({ id, nombre, icono }));
  },

  async vehiculos(marca, modelo, anio) {
    const piezas = (await piezasCatalogo()).filter((p) => p.veh_marca);
    const unicos = (xs: (string | undefined)[]) => [...new Set(xs.filter(Boolean) as string[])].sort();
    if (!marca) return { nivel: "marca", opciones: unicos(piezas.map((p) => p.veh_marca)) };
    if (!modelo) return { nivel: "modelo", opciones: unicos(piezas.filter((p) => p.veh_marca === marca).map((p) => p.veh_modelo)) };
    const delModelo = piezas.filter((p) => p.veh_marca === marca && p.veh_modelo === modelo);
    if (!anio) {
      const anios = new Set<number>();
      delModelo.forEach((p) => {
        for (let a = p.anio_desde!; a <= p.anio_hasta!; a++) anios.add(a);
      });
      return { nivel: "anio", opciones: [...anios].sort((a, b) => b - a).map(String) };
    }
    const n = Number(anio);
    return { nivel: "motor", opciones: unicos(delModelo.filter((p) => p.anio_desde! <= n && p.anio_hasta! >= n).map((p) => p.motor)) };
  },

  async piezas(f) {
    usuarioActual();
    await esperar();
    let piezas = await piezasCatalogo();
    if (f.q) {
      const q = sinAcentos(f.q.trim());
      piezas = piezas.filter((p) => [p.codigo, p.referencia, p.nombre].some((t) => sinAcentos(t).includes(q)));
    }
    if (f.vehiculo) {
      const [m, mo, a, mot] = `${f.vehiculo}|||`.split("|");
      piezas = piezas.filter(
        (p) =>
          (!m || p.veh_marca === m) &&
          (!mo || p.veh_modelo === mo) &&
          (!mot || p.motor === mot) &&
          (!a || (p.anio_desde! <= Number(a) && p.anio_hasta! >= Number(a))),
      );
    }
    if (f.categoria) piezas = piezas.filter((p) => p.categoria === f.categoria);
    if (f.marca) piezas = piezas.filter((p) => p.marca.toLowerCase() === f.marca!.toLowerCase());
    let resumenes = piezas.map(resumen);
    if (f.existencia) resumenes = resumenes.filter((p) => p.existencia === f.existencia);
    const pagina = Math.max(1, f.pagina ?? 1);
    return { total: resumenes.length, pagina, piezas: resumenes.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA) };
  },

  async pieza(codigo) {
    usuarioActual();
    await esperar();
    const p = await buscarPieza(codigo);
    if (!p) throw new ErrorApi(404, "Esa pieza no existe en el catálogo.");
    const todas = await piezasCatalogo();
    const inicial = existenciasIniciales(p.codigo);
    const descontado = leerEstado().descontado[p.codigo] ?? 0;
    const duarte = Math.max(0, inicial.Duarte - descontado);
    const santiago = Math.max(0, inicial.Santiago - Math.max(0, descontado - inicial.Duarte));
    const mismoVehiculo = (x: PiezaCatalogo) => x.veh_marca === p.veh_marca && x.veh_modelo === p.veh_modelo;
    const alternativas = todas.filter((x) => x.codigo !== p.codigo && x.categoria === p.categoria && (p.veh_marca ? mismoVehiculo(x) : true)).slice(0, 3);
    const seCompraCon = todas.filter((x) => x.categoria !== p.categoria && p.veh_marca && mismoVehiculo(x)).slice(0, 3);
    const compatibilidad = p.veh_marca
      ? [`${p.veh_marca} ${p.veh_modelo} ${p.anio_desde}-${p.anio_hasta}${p.motor ? ` · ${p.motor}` : ""}`]
      : [];
    const detalle: PiezaDetalle = {
      ...resumen(p),
      fotos: p.fotos.map(foto),
      almacenes: ALMACENES.map((almacen) => ({ almacen, cantidad: almacen === "Duarte" ? duarte : santiago })),
      alternativas: alternativas.map(resumen),
      compatibilidad,
      se_compra_con: seCompraCon.map(resumen),
    };
    return detalle;
  },

  async carrito() {
    const { tienda } = tiendaActual();
    return armarCarrito(tienda.id);
  },

  async ponerLinea(codigo, cantidad) {
    const { tienda } = tiendaActual();
    const p = await buscarPieza(codigo);
    if (!p) throw new ErrorApi(404, "Esa pieza no existe en el catálogo.");
    const estado = leerEstado();
    estado.carritos[tienda.id] = { ...estado.carritos[tienda.id], [p.codigo]: Math.max(1, Math.round(cantidad)) };
    guardar();
    await esperar();
    return armarCarrito(tienda.id);
  },

  async quitarLinea(codigo) {
    const { tienda } = tiendaActual();
    const estado = leerEstado();
    const lineas = { ...estado.carritos[tienda.id] };
    delete lineas[codigo];
    estado.carritos[tienda.id] = lineas;
    guardar();
    await esperar();
    return armarCarrito(tienda.id);
  },

  async validarRapido(lineas) {
    tiendaActual();
    await esperar();
    return Promise.all(
      lineas.map(async (l) => {
        const p = await buscarPieza(l.codigo);
        if (!p) return { codigo: l.codigo, cantidad: l.cantidad, resultado: "no_existe" as const, pieza: null };
        const r = resumen(p);
        return {
          codigo: p.codigo,
          cantidad: l.cantidad,
          resultado: cantidadTotal(p.codigo) < l.cantidad ? ("sin_existencia" as const) : ("encontrado" as const),
          pieza: r,
        };
      }),
    );
  },

  async pedidos(estado) {
    const { tienda } = tiendaActual();
    await esperar();
    const todos = await todosLosPedidos(tienda.id, tienda.nombre);
    return estado ? todos.filter((p) => p.estado === estado) : todos;
  },

  async enviarPedido() {
    const { tienda } = tiendaActual();
    const carrito = await armarCarrito(tienda.id);
    if (!carrito.lineas.length) throw new ErrorApi(400, "Tu carrito está vacío.");
    const credito = creditoDe(tienda.id);
    if (tienda.limite > 0 && credito.bloqueada) throw new ErrorApi(423, "Tu cuenta está bloqueada por facturas de más de 60 días. Paga para desbloquearla.");
    const estadoGlobal = leerEstado();
    const ahora = new Date();
    const enEspera = tienda.limite > 0 && carrito.total > credito.disponible;
    estadoGlobal.siguientePedido += 1;
    const id = `P-26-${estadoGlobal.siguientePedido}`;
    const historial: Pedido["historial"] = [{ estado: "recibido", fecha: ahora.toISOString() }];
    if (enEspera) historial.push({ estado: "en_espera_de_credito", fecha: ahora.toISOString() });
    else historial.push({ estado: "aprobado", fecha: new Date(ahora.getTime() + 2000).toISOString() });
    const pedido: Pedido = {
      id,
      tienda: tienda.nombre,
      canal: "web",
      estado: enEspera ? "en_espera_de_credito" : "aprobado",
      recibido: ahora.toISOString(),
      fuera_de_horario: fueraDeHorario(ahora),
      almacen: "Duarte",
      lineas: carrito.lineas,
      total: carrito.total,
      orden_sap: enEspera ? null : String(500300 + estadoGlobal.siguientePedido - 10900),
      en_cola: false,
      factura: null,
      historial,
    };
    for (const l of carrito.lineas) estadoGlobal.descontado[l.pieza.codigo] = (estadoGlobal.descontado[l.pieza.codigo] ?? 0) + l.cantidad;
    estadoGlobal.pedidos.push(pedido);
    estadoGlobal.carritos[tienda.id] = {};
    guardar();
    await esperar();
    return pedido;
  },

  async pedido(id) {
    const { tienda } = tiendaActual();
    await esperar();
    const p = (await todosLosPedidos(tienda.id, tienda.nombre)).find((x) => x.id === id);
    if (!p) throw new ErrorApi(404, "Ese pedido no existe.");
    return p;
  },

  async credito() {
    const { tienda } = soloDueno();
    await esperar();
    return creditoDe(tienda.id);
  },

  async facturas(estado) {
    const { tienda } = soloDueno();
    await esperar();
    const todas = facturasDe(tienda.id);
    return estado ? todas.filter((f) => f.estado === estado) : todas;
  },

  async pagar(metodo, monto, facturas, comprobante_url) {
    soloDueno();
    await esperar();
    const estado = leerEstado();
    const pago: Pago = {
      id: `PG-${String(91 + estado.pagos.length).padStart(5, "0")}`,
      metodo,
      monto,
      // Sin simulador de Azul en la fuente local: la tarjeta se aprueba al instante.
      estado: metodo === "tarjeta" ? "aprobado" : "por_validar",
      pagina_de_pago: null,
      facturas,
    };
    void comprobante_url;
    if (pago.estado === "aprobado") for (const f of facturas) estado.pagado[f] = monto;
    estado.pagos.push(pago);
    guardar();
    return pago;
  },

  async pago(id) {
    soloDueno();
    await esperar();
    const pago = leerEstado().pagos.find((p) => p.id === id);
    if (!pago) throw new ErrorApi(404, "Ese pago no existe.");
    return pago;
  },

  async devoluciones() {
    tiendaActual();
    await esperar();
    return leerEstado().devoluciones;
  },

  async pedirDevolucion(datos) {
    tiendaActual();
    await esperar();
    const estado = leerEstado();
    const devolucion: Devolucion = {
      id: `D-${String(34 + estado.devoluciones.length).padStart(5, "0")}`,
      factura: datos.factura,
      codigo: datos.codigo,
      cantidad: datos.cantidad,
      motivo: datos.motivo,
      estado: "recibida",
      nota_credito: null,
    };
    estado.devoluciones.unshift(devolucion);
    guardar();
    return devolucion;
  },

  async preguntas() {
    const { u } = tiendaActual();
    await esperar();
    const base = [
      { id: "banda-lancer-2005", texto: "La banda de freno del Lancer 2005" },
      { id: "que-me-falta", texto: "¿Qué me falta de lo que pido siempre?" },
      { id: "donde-va-mi-pedido", texto: "¿Dónde va mi pedido?" },
    ];
    return u.rol === "tienda-dueno" ? [...base, { id: "cuanto-debo", texto: "¿Cuánto debo y qué se me vence?" }] : base;
  },

  async responder(id): Promise<RespuestaAsistente> {
    const { tienda } = tiendaActual();
    await esperar();
    const piezas = await piezasCatalogo();
    if (id === "banda-lancer-2005") {
      const bandas = piezas.filter(
        (p) => p.categoria === "frenos" && p.veh_modelo === "Lancer" && p.anio_desde! <= 2005 && p.anio_hasta! >= 2005,
      );
      return {
        texto: bandas.length
          ? `Para Mitsubishi Lancer 2005 tenemos ${bandas.length} ${bandas.length === 1 ? "pieza" : "piezas"} de frenos en el catálogo:`
          : "No encontramos piezas de frenos del Lancer 2005 en el catálogo.",
        piezas: bandas.slice(0, 4).map(resumen),
        accion: null,
      };
    }
    if (id === "que-me-falta") {
      const pedidos = await pedidosDeEjemplo(tienda.id, tienda.nombre);
      const frecuentes = pedidos.flatMap((p) => p.lineas.map((l) => l.pieza)).slice(0, 4);
      return {
        texto: `Sueles pedir estas ${frecuentes.length} piezas y no las tienes en el carrito.`,
        piezas: frecuentes,
        accion: "agregar_todo_al_carrito",
      };
    }
    if (id === "donde-va-mi-pedido") {
      const abierto = (await todosLosPedidos(tienda.id, tienda.nombre)).find((p) => !["entregado", "rechazado"].includes(p.estado));
      return {
        texto: abierto
          ? `Tu pedido ${abierto.id} está ${abierto.estado.replace(/_/g, " ")} en el almacén ${abierto.almacen}.`
          : "No tienes pedidos abiertos. Todos están entregados.",
        piezas: [],
        accion: abierto ? `ver_pedido:${abierto.id}` : null,
      };
    }
    if (id === "cuanto-debo") {
      const facturas = facturasDe(tienda.id).filter((f) => f.saldo > 0);
      const total = facturas.reduce((a, f) => a + f.saldo, 0);
      const vencidas = facturas.filter((f) => f.estado === "vencida");
      return {
        texto: `Debes RD$ ${total.toLocaleString("en-US", { maximumFractionDigits: 2 })} en ${facturas.length} facturas. ${
          vencidas.length ? `${vencidas.length} ya ${vencidas.length === 1 ? "venció" : "vencieron"}.` : "Ninguna está vencida."
        }`,
        piezas: [],
        accion: "ir_a_pagos",
      };
    }
    throw new ErrorApi(404, "No tengo respuesta para esa pregunta.");
  },
};
