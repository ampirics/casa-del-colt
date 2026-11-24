import { intencion } from "./intencion";
import { ErrorApi } from "./local";
import { URL_API } from "./red";
import type { Api, Carrito, Credito, LineaCarrito, Pedido, PiezaDetalle, PiezaResumen, RespuestaAsistente } from "./tipos";

const BASE = URL_API;
let token: string | null = null;

async function pedir<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(BASE + ruta, {
      method: opciones.metodo ?? "GET",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi("sin_conexion", "Sin conexión");
  }
  if (r.status === 401) throw new ErrorApi("credenciales", "Usuario o contraseña incorrectos");
  if (r.status === 404) throw new ErrorApi("no_existe", "No existe");
  if (r.status === 423) throw new ErrorApi("bloqueada", "Tu cuenta está bloqueada por facturas de más de 60 días");
  if (!r.ok) throw new ErrorApi("invalido", `La API respondió ${r.status}`);
  return (await r.json()) as T;
}

const noEnContrato = (que: string) => () => Promise.reject(new ErrorApi("invalido", `${que} todavía no está en el contrato de la API`));

const pieza = (p: any): PiezaResumen => ({
  codigo: p.codigo,
  nombre: p.nombre,
  marca: p.marca ?? "",
  referencia: p.referencia ?? "",
  precio: p.precio,
  existencia: p.existencia,
  cantidadTotal: p.cantidad_total ?? (p.existencia === "sin" ? 0 : p.existencia === "pocas" ? 3 : 20),
  categoria: p.categoria ?? "motor",
  foto: p.foto ? String(p.foto).replace(/^https?:\/\/[^/]+\//, "") : null,
  alternativas: p.alternativas?.length ?? 0,
});
const linea = (l: any): LineaCarrito => ({ pieza: pieza(l.pieza), cantidad: l.cantidad, subtotal: l.subtotal, porConfirmar: !!l.por_confirmar });
const carrito = (c: any): Carrito => ({
  lineas: (c.lineas ?? []).map(linea),
  unidades: (c.lineas ?? []).reduce((a: number, l: any) => a + l.cantidad, 0),
  subtotal: c.subtotal,
  itbis: c.itbis,
  total: c.total,
  pasaDelDisponiblePor: c.pasa_del_disponible_por ?? 0,
});
const pedido = (p: any): Pedido => ({
  id: p.id,
  tienda: p.tienda,
  canal: p.canal,
  estado: p.estado,
  recibido: p.recibido,
  fueraDeHorario: !!p.fuera_de_horario,
  almacen: p.almacen,
  lineas: (p.lineas ?? []).map(linea),
  subtotal: p.subtotal ?? Math.round((p.total / 1.18) * 100) / 100,
  itbis: p.itbis ?? Math.round((p.total - p.total / 1.18) * 100) / 100,
  total: p.total,
  ordenSap: p.orden_sap ?? null,
  enCola: !!p.en_cola,
  factura: p.factura ?? null,
  historial: p.historial ?? [],
});

async function responder(id: string): Promise<RespuestaAsistente> {
  const r: any = await pedir(`/v1/asistente/preguntas/${encodeURIComponent(id)}`, { metodo: "POST" });
  return { texto: r.texto, piezas: (r.piezas ?? []).map((p: any) => ({ pieza: pieza(p), cantidad: 1 })), filas: [], accion: r.accion === "agregar_todo_al_carrito" ? { tipo: "agregar_todo", etiqueta: "Agregar todo al carrito" } : null };
}

export const apiRemota: Api = {
  entrar: async (usuario, clave) => {
    const s: any = await pedir("/v1/sesion", { metodo: "POST", cuerpo: { usuario, clave } });
    token = s.token;
    return {
      token: s.token,
      usuario: { usuario: s.usuario, nombre: s.nombre ?? s.usuario, rol: s.rol },
      tienda: { id: s.tienda?.id ?? "", nombre: s.tienda?.nombre ?? "", razonSocial: s.tienda?.nombre ?? "", rnc: "", ciudad: "", direccion: "", cliente: "", vendedor: { nombre: "", telefono: "" }, estadoCuenta: "activa" },
    };
  },
  buscarTiendaPorRnc: noEnContrato("El registro por RNC"),
  solicitarRegistro: noEnContrato("El registro por RNC"),
  opcionesVehiculo: async (v) => {
    const q = new URLSearchParams(Object.entries(v).filter(([, x]) => !!x) as [string, string][]).toString();
    const r: any = await pedir(`/v1/catalogo/vehiculos${q ? "?" + q : ""}`);
    return { marcas: r.nivel === "marca" ? r.opciones : [], modelos: r.nivel === "modelo" ? r.opciones : [], motores: r.nivel === "motor" ? r.opciones : [] };
  },
  buscarPiezas: async (f) => {
    const q = new URLSearchParams();
    if (f.q) q.set("q", f.q);
    if (f.categoria) q.set("categoria", f.categoria);
    if (f.marca) q.set("marca", f.marca);
    if (f.soloDisponibles) q.set("existencia", "disponible");
    if (f.vehiculo?.marca) q.set("vehiculo", [f.vehiculo.marca, f.vehiculo.modelo ?? "", "", f.vehiculo.motor ?? ""].join("|"));
    const r: any = await pedir(`/v1/catalogo/piezas?${q}`);
    const piezas = (r.piezas ?? []).map(pieza) as PiezaResumen[];
    return { total: r.total ?? piezas.length, piezas, marcas: [...new Set(piezas.map((p) => p.marca).filter(Boolean))] };
  },
  pieza: async (codigo) => {
    const p: any = await pedir(`/v1/catalogo/piezas/${encodeURIComponent(codigo)}`);
    return { ...pieza(p), fotos: (p.fotos ?? []).filter((x: string) => x !== "string"), almacenes: p.almacenes ?? [], alternativasDetalle: (p.alternativas ?? []).map(pieza), compatibilidad: p.compatibilidad ?? [], vehiculo: null, seCompraCon: (p.se_compra_con ?? []).map(pieza) } satisfies PiezaDetalle;
  },
  frecuentes: noEnContrato("Las compras frecuentes"),
  comprarDeNuevo: noEnContrato("Comprar de nuevo"),
  carrito: async () => carrito(await pedir("/v1/carrito")),
  ponerEnCarrito: async (codigo, cantidad) => carrito(await pedir(`/v1/carrito/lineas/${encodeURIComponent(codigo)}`, { metodo: "PUT", cuerpo: { cantidad } })),
  quitarDelCarrito: async (codigo) => carrito(await pedir(`/v1/carrito/lineas/${encodeURIComponent(codigo)}`, { metodo: "DELETE" })),
  validarRapido: async (texto) => {
    const lineas = texto
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const m = l.match(/^(\S+?)(?:\s*[x×*,;\t ]\s*(\d{1,4}))?$/i);
        return { codigo: (m ? m[1] : l).toUpperCase(), cantidad: m && m[2] ? Number(m[2]) : 1 };
      });
    const r: any[] = await pedir("/v1/pedidos/rapido/validar", { metodo: "POST", cuerpo: { lineas } });
    return r.map((x, i) => ({ linea: i + 1, codigo: x.codigo, cantidad: x.cantidad, resultado: x.resultado, pieza: x.pieza ? pieza(x.pieza) : null, sugerencia: null }));
  },
  enviarPedido: async () => pedido(await pedir("/v1/pedidos", { metodo: "POST", cuerpo: { canal: "app" } })),
  pedidos: async () => ((await pedir("/v1/pedidos")) as any[]).map(pedido),
  pedido: async (id) => pedido(await pedir(`/v1/pedidos/${encodeURIComponent(id)}`)),
  repetirPedido: noEnContrato("Repetir un pedido"),
  credito: async () => {
    const c: any = await pedir("/v1/cuenta/credito");
    return { limite: c.limite, usado: c.usado, disponible: c.disponible, plazoDias: c.plazo_dias, bloqueada: c.bloqueada, facturasVencidas: c.facturas_vencidas } satisfies Credito;
  },
  facturas: async () => ((await pedir("/v1/cuenta/facturas")) as any[]).map((f) => ({ numero: f.numero, tipo: f.tipo, fecha: f.fecha, vence: f.vence, monto: f.monto, saldo: f.saldo, estado: f.estado, pedido: null })),
  pagar: async (d) => {
    const p: any = await pedir("/v1/pagos", { metodo: "POST", cuerpo: { metodo: d.metodo, monto: d.monto, facturas: d.facturas, comprobante_url: d.comprobante ?? null } });
    return { id: p.id, metodo: p.metodo, monto: p.monto, estado: p.estado, facturas: p.facturas ?? [], fecha: new Date().toISOString(), motivo: null };
  },
  pago: async (id) => {
    const p: any = await pedir(`/v1/pagos/${encodeURIComponent(id)}`);
    return { id: p.id, metodo: p.metodo, monto: p.monto, estado: p.estado, facturas: p.facturas ?? [], fecha: new Date().toISOString(), motivo: null };
  },
  devoluciones: async () => ((await pedir("/v1/devoluciones")) as any[]).map((d) => ({ id: d.id, factura: d.factura, codigo: d.codigo, nombre: d.codigo, cantidad: d.cantidad, motivo: d.motivo, estado: d.estado, notaCredito: d.nota_credito ?? null, fecha: new Date().toISOString() })),
  solicitarDevolucion: async (d) => {
    const r: any = await pedir("/v1/devoluciones", { metodo: "POST", cuerpo: { factura: d.factura, codigo: d.codigo, cantidad: d.cantidad, motivo: d.motivo, foto_url: d.foto ?? null } });
    return { id: r.id, factura: r.factura, codigo: r.codigo, nombre: r.codigo, cantidad: r.cantidad, motivo: r.motivo, estado: r.estado, notaCredito: r.nota_credito ?? null, fecha: new Date().toISOString() };
  },
  notificaciones: noEnContrato("Las notificaciones"),
  marcarLeidas: async () => {},
  preguntasAsistente: async () => pedir("/v1/asistente/preguntas"),
  responderAsistente: responder,
  cartera: noEnContrato("La cartera del vendedor"),
  atender: noEnContrato("La cartera del vendedor"),
  resumenVendedor: noEnContrato("El resumen del vendedor"),
  registrarVisita: noEnContrato("Las visitas del vendedor"),
  ponerDescuento: noEnContrato("El descuento del vendedor"),
  fichaCliente: noEnContrato("La ficha del cliente"),
  editarCliente: noEnContrato("La ficha del cliente"),
  registrarCliente: noEnContrato("El alta de clientes por el vendedor"),
  registrarDemanda: noEnContrato("La demanda no atendida del vendedor"),
  usuariosTienda: noEnContrato("Los usuarios de la tienda"),
  agregarUsuario: noEnContrato("Los usuarios de la tienda"),
  quitarUsuario: noEnContrato("Los usuarios de la tienda"),
  preguntarAsistente: async (texto) => {
    const i = intencion(texto);
    if (i.tipo === "debo" || i.tipo === "pedido" || i.tipo === "falta") return responder(i.tipo);
    if (i.tipo !== "buscar" || !i.q) return { texto: "Puedo buscarte una pieza, decirte cuánto debes, dónde va tu pedido o qué te falta de lo que pides siempre.", piezas: [], filas: [], accion: null };
    const r = await apiRemota.buscarPiezas({ q: i.q });
    if (r.total === 0) return { texto: `No encontré nada en el catálogo para «${i.q}».`, piezas: [], filas: [], accion: { tipo: "ir", etiqueta: "Buscar por vehículo", destino: "/vehiculo" } };
    return { texto: `Encontré ${r.total} para «${i.q}»:`, piezas: r.piezas.slice(0, 4).map((p) => ({ pieza: p, cantidad: 1 })), filas: [], accion: r.total > 4 ? { tipo: "ir", etiqueta: `Ver las ${r.total} en el catálogo`, destino: `/buscar?q=${encodeURIComponent(i.q)}` } : null };
  },
};
