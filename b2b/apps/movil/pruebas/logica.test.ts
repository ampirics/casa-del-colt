import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { apiLocal as api, demo, ErrorApi } from "../src/api/local";

const CLAVE = "Pista2026";
const entrar = (u: string) => api.entrar(u, CLAVE);
const rechaza = async (f: () => Promise<unknown>, codigo: string) => {
  await assert.rejects(f, (e: unknown) => e instanceof ErrorApi && e.codigo === codigo);
};

beforeEach(() => demo.reiniciar());

test("no entra con una clave incorrecta", async () => {
  await rechaza(() => api.entrar("dueno@rap.demo", "otra"), "credenciales");
});

test("el crédito cuadra: disponible = límite - usado", async () => {
  await entrar("dueno@rap.demo");
  const c = await api.credito();
  assert.equal(c.limite, 350000);
  assert.equal(Math.round((c.usado + c.disponible) * 100), 35000000);
  assert.equal(c.bloqueada, false);
  assert.ok(c.facturasVencidas >= 1);
});

test("el carrito calcula subtotal, ITBIS 18 % y total", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  const [a, b] = piezas;
  await api.ponerEnCarrito(a.codigo, 3);
  const c = await api.ponerEnCarrito(b.codigo, 2);
  const subtotal = a.precio * 3 + b.precio * 2;
  assert.equal(c.subtotal, subtotal);
  assert.equal(c.itbis, Math.round(subtotal * 0.18 * 100) / 100);
  assert.equal(c.total, Math.round((c.subtotal + c.itbis) * 100) / 100);
  assert.equal(c.unidades, 5);
  const d = await api.quitarDelCarrito(a.codigo);
  assert.equal(d.lineas.length, 1);
});

test("no acepta cantidades inválidas", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({});
  await rechaza(() => api.ponerEnCarrito(piezas[0].codigo, 0), "invalido");
  await rechaza(() => api.ponerEnCarrito(piezas[0].codigo, 1.5), "invalido");
  await rechaza(() => api.ponerEnCarrito("NO-EXISTE", 1), "no_existe");
});

test("pedir más de lo que hay marca la línea por confirmar", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({});
  const p = piezas.find((x) => x.cantidadTotal > 0)!;
  const c = await api.ponerEnCarrito(p.codigo, p.cantidadTotal + 1);
  assert.equal(c.lineas[0].porConfirmar, true);
  const c2 = await api.ponerEnCarrito(p.codigo, p.cantidadTotal);
  assert.equal(c2.lineas[0].porConfirmar, false);
});

test("un pedido dentro del disponible entra como recibido y consume crédito", async () => {
  await entrar("dueno@rap.demo");
  const antes = await api.credito();
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  const barata = [...piezas].sort((a, b) => a.precio - b.precio)[0];
  await api.ponerEnCarrito(barata.codigo, 1);
  const p = await api.enviarPedido();
  assert.equal(p.estado, "recibido");
  assert.match(p.id, /^P-26-\d+$/);
  const despues = await api.credito();
  assert.equal(Math.round((antes.disponible - despues.disponible) * 100), Math.round(p.total * 100));
  assert.equal((await api.carrito()).lineas.length, 0);
  assert.equal((await api.pedidos())[0].id, p.id);
});

test("un pedido que pasa el disponible queda en espera y no consume crédito", async () => {
  await entrar("dueno@rap.demo");
  const antes = await api.credito();
  const { piezas } = await api.buscarPiezas({});
  const cara = [...piezas].sort((a, b) => b.precio - a.precio)[0];
  const c = await api.ponerEnCarrito(cara.codigo, Math.ceil(antes.disponible / cara.precio) + 5);
  assert.ok(c.pasaDelDisponiblePor > 0);
  const p = await api.enviarPedido();
  assert.equal(p.estado, "en_espera_de_credito");
  assert.equal(p.ordenSap, null);
  assert.equal((await api.credito()).disponible, antes.disponible);
});

test("no se envía un carrito vacío", async () => {
  await entrar("dueno@rap.demo");
  await rechaza(() => api.enviarPedido(), "invalido");
});

test("la tienda bloqueada no puede pedir y se desbloquea al pagar", async () => {
  await entrar("dueno@santiago.demo");
  assert.equal((await api.credito()).bloqueada, true);
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  await api.ponerEnCarrito(piezas[0].codigo, 1);
  await rechaza(() => api.enviarPedido(), "bloqueada");
  const vencida = (await api.facturas()).find((f) => f.numero === "B0100017511")!;
  const pago = await api.pagar({ metodo: "tarjeta", facturas: [vencida.numero], monto: vencida.saldo, tarjeta: "4242 4242 4242 4242" });
  assert.equal(pago.estado, "aprobado");
  assert.equal((await api.credito()).bloqueada, false);
  assert.equal((await api.enviarPedido()).tienda, "Repuestos y Accesorios Santiago");
});

test("la tarjeta rechazada no cambia el saldo", async () => {
  await entrar("dueno@rap.demo");
  const antes = await api.credito();
  const f = (await api.facturas()).find((x) => x.saldo > 0)!;
  const pago = await api.pagar({ metodo: "tarjeta", facturas: [f.numero], monto: f.saldo, tarjeta: "4242 4242 4242 0000" });
  assert.equal(pago.estado, "rechazado");
  assert.equal((await api.credito()).usado, antes.usado);
});

test("pagar con tarjeta baja el saldo y sube el disponible", async () => {
  await entrar("dueno@rap.demo");
  const antes = await api.credito();
  const f = (await api.facturas()).find((x) => x.saldo > 0)!;
  const pago = await api.pagar({ metodo: "tarjeta", facturas: [f.numero], monto: 1, tarjeta: "4242 4242 4242 4242" });
  assert.equal(pago.monto, f.monto);
  const despues = await api.credito();
  assert.equal(Math.round((despues.disponible - antes.disponible) * 100), Math.round(f.monto * 100));
  assert.equal((await api.facturas()).find((x) => x.numero === f.numero)!.estado, "pagada");
  await rechaza(() => api.pagar({ metodo: "tarjeta", facturas: [f.numero], monto: 1, tarjeta: "4242 4242 4242 4242" }), "invalido");
});

test("la transferencia queda por validar y no baja el saldo", async () => {
  await entrar("dueno@rap.demo");
  const antes = await api.credito();
  const f = (await api.facturas()).find((x) => x.saldo > 0)!;
  const pago = await api.pagar({ metodo: "transferencia", facturas: [f.numero], monto: f.saldo, comprobante: "foto.jpg" });
  assert.equal(pago.estado, "por_validar");
  assert.equal((await api.credito()).usado, antes.usado);
});

test("el comprador no puede pagar", async () => {
  await entrar("compras@rap.demo");
  const f = (await api.facturas()).find((x) => x.saldo > 0)!;
  await rechaza(() => api.pagar({ metodo: "tarjeta", facturas: [f.numero], monto: f.saldo, tarjeta: "4242 4242 4242 4242" }), "sin_permiso");
});

test("la tienda sin crédito pide sin quedar en espera", async () => {
  await entrar("dueno@kyp.demo");
  const c0 = await api.credito();
  assert.equal(c0.limite, 0);
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  const c = await api.ponerEnCarrito(piezas[0].codigo, 2);
  assert.equal(c.pasaDelDisponiblePor, 0);
  assert.equal((await api.enviarPedido()).estado, "recibido");
});

test("la cuenta en revisión no puede pedir", async () => {
  await entrar("nuevo@nortenos.demo");
  const { piezas } = await api.buscarPiezas({});
  await api.ponerEnCarrito(piezas[0].codigo, 1);
  await rechaza(() => api.enviarPedido(), "sin_permiso");
});

test("el pedido rápido entiende varios formatos y detecta errores", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  const a = piezas.find((p) => p.cantidadTotal >= 10)!;
  const conRef = piezas.find((p) => p.referencia && p.codigo !== a.codigo)!;
  const r = await api.validarRapido(`${a.codigo} x4\n${a.codigo.toLowerCase()},2\n${conRef.referencia} 1\nLC999999 2\n${a.codigo} x9999\n\n${a.codigo}`);
  assert.deepEqual(
    r.map((l) => [l.resultado, l.cantidad]),
    [["encontrado", 4], ["encontrado", 2], ["encontrado", 1], ["no_existe", 2], ["sin_existencia", 9999], ["encontrado", 1]]
  );
  assert.equal(r[0].pieza!.codigo, a.codigo);
  assert.equal(r[3].pieza, null);
});

test("repetir un pedido suma sus líneas al carrito", async () => {
  await entrar("dueno@rap.demo");
  const [ultimo] = await api.pedidos();
  const c = await api.repetirPedido(ultimo.id);
  assert.equal(c.lineas.length, ultimo.lineas.length);
  const c2 = await api.repetirPedido(ultimo.id);
  assert.equal(c2.unidades, c.unidades * 2);
});

test("la búsqueda encuentra por código, referencia, nombre sin acentos y vehículo", async () => {
  await entrar("dueno@rap.demo");
  const porCodigo = await api.buscarPiezas({ q: "lc101437" });
  assert.equal(porCodigo.piezas[0].codigo, "LC101437");
  assert.ok((await api.buscarPiezas({ q: "D6110" })).total >= 1);
  assert.ok((await api.buscarPiezas({ q: "bujia" })).total >= 1);
  const v = await api.opcionesVehiculo({ marca: "Hyundai" });
  assert.ok(v.modelos.includes("Tucson"));
  const tucson = await api.buscarPiezas({ vehiculo: { marca: "Hyundai", modelo: "Tucson" } });
  assert.ok(tucson.total > 0);
  assert.equal((await api.buscarPiezas({ q: "xyzxyz" })).total, 0);
  const soloFrenos = await api.buscarPiezas({ categoria: "frenos" });
  assert.ok(soloFrenos.piezas.every((p) => p.categoria === "frenos"));
});

test("las alternativas de una pieza son la misma pieza en otra marca", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({});
  const con = piezas.find((p) => p.alternativas > 0)!;
  const d = await api.pieza(con.codigo);
  assert.equal(d.alternativasDetalle.length, con.alternativas);
  assert.ok(d.alternativasDetalle.every((x) => x.codigo !== d.codigo));
  assert.equal(d.almacenes.reduce((a, x) => a + x.cantidad, 0), d.cantidadTotal);
});

test("la devolución no puede pasar de lo comprado", async () => {
  await entrar("dueno@rap.demo");
  const f = (await api.facturas()).find((x) => x.pedido === "P-26-10852")!;
  const p = await api.pedido("P-26-10852");
  const l = p.lineas[0];
  await rechaza(() => api.solicitarDevolucion({ factura: f.numero, codigo: l.pieza.codigo, cantidad: l.cantidad + 1, motivo: "Pieza equivocada" }), "invalido");
  const d = await api.solicitarDevolucion({ factura: f.numero, codigo: l.pieza.codigo, cantidad: l.cantidad, motivo: "Pieza equivocada" });
  assert.equal(d.estado, "recibida");
  await rechaza(() => api.solicitarDevolucion({ factura: f.numero, codigo: l.pieza.codigo, cantidad: 1, motivo: "Pieza equivocada" }), "invalido");
  await rechaza(() => api.solicitarDevolucion({ factura: f.numero, codigo: "LC000000", cantidad: 1, motivo: "x" }), "invalido");
});

test("sin conexión todo falla con el mismo código y se recupera", async () => {
  await entrar("dueno@rap.demo");
  demo.ponerSinConexion(true);
  await rechaza(() => api.credito(), "sin_conexion");
  await rechaza(() => api.buscarPiezas({}), "sin_conexion");
  demo.ponerSinConexion(false);
  assert.ok((await api.credito()).limite > 0);
});

test("el asistente responde con los datos de la tienda", async () => {
  await entrar("dueno@rap.demo");
  const falta = await api.responderAsistente("falta");
  assert.equal(falta.piezas.length, 4);
  assert.equal(falta.accion?.tipo, "agregar_todo");
  for (const x of falta.piezas) await api.ponerEnCarrito(x.pieza.codigo, x.cantidad);
  assert.equal((await api.responderAsistente("falta")).piezas.length, 0);
  assert.equal((await api.responderAsistente("pedido")).accion?.destino, "/pedido/P-26-10871");
  assert.equal((await api.responderAsistente("debo")).filas.length, 3);
});

test("el asistente entiende texto libre y busca en el catálogo", async () => {
  await entrar("dueno@rap.demo");
  assert.equal((await api.preguntarAsistente("oye, ¿cuánto debo?")).filas.length, 3);
  assert.equal((await api.preguntarAsistente("dónde va mi pedido")).accion?.destino, "/pedido/P-26-10871");
  const repetir = await api.preguntarAsistente("repíteme el último pedido");
  assert.equal(repetir.accion?.tipo, "agregar_todo");
  assert.ok(repetir.piezas.length > 0);
  const { piezas } = await api.buscarPiezas({ q: "filtro" });
  const busca = await api.preguntarAsistente("¿Tienes filtro?");
  assert.ok(busca.piezas.length > 0 && busca.piezas.length <= 4);
  for (const x of busca.piezas) assert.ok(piezas.some((p) => p.codigo === x.pieza.codigo && p.precio === x.pieza.precio));
  const nada = await api.preguntarAsistente("zzqqxx");
  assert.equal(nada.piezas.length, 0);
  assert.equal(nada.accion?.destino, "/vehiculo");
  assert.equal((await api.preguntarAsistente("hola")).piezas.length, 0);
  assert.ok((await api.preguntarAsistente("quién es mi vendedor")).filas.some((f) => f.valor === "Luis Almonte"));
});

test("el vendedor toma pedidos por sus clientes, con descuento y comisión", async () => {
  const sesion = await entrar("vendedor@lcdc.demo");
  assert.equal(sesion.vendedor?.nombre, "Luis Almonte");
  const cartera = await api.cartera();
  assert.deepEqual(cartera.map((c) => c.id), ["rap", "santiago", "nueva"]);
  assert.equal(cartera.find((c) => c.id === "santiago")?.estado, "bloqueada");
  assert.equal(cartera.find((c) => c.id === "nueva")?.estado, "pendiente");
  await rechaza(() => api.atender("kyp"), "sin_permiso");

  const antes = await api.resumenVendedor();
  assert.equal((await api.atender("rap")).tienda.id, "rap");
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  await api.ponerEnCarrito(piezas[0].codigo, 2);
  const conTope = await api.ponerDescuento(5);
  assert.equal(conTope.pasaTopeDescuento, false);
  assert.equal(conTope.descuento, Math.round(conTope.subtotal * 5) / 100);
  assert.equal(conTope.total, Math.round((conTope.subtotal - conTope.descuento! + conTope.itbis) * 100) / 100);
  const sobre = await api.ponerDescuento(8);
  assert.equal(sobre.pasaTopeDescuento, true);
  assert.equal((await api.ponerDescuento(40)).descuentoPct, 15);
  await api.ponerDescuento(8);
  const pedido = await api.enviarPedido();
  assert.equal(pedido.tomadoPor, "Luis Almonte");
  assert.equal(pedido.descuentoPorAprobar, true);
  assert.equal((await api.carrito()).descuentoPct, 0);

  const despues = await api.resumenVendedor();
  assert.equal(despues.pedidosHoy.length, 1);
  assert.ok(despues.ventasMes > antes.ventasMes);
  assert.equal(despues.comisionMes, Math.round(despues.ventasMes * 2.5) / 100);
  assert.equal((await api.registrarVisita("rap")).filter((c) => c.visitaHoy).length, 1);

  await api.atender("santiago");
  await api.ponerEnCarrito(piezas[0].codigo, 1);
  await rechaza(() => api.enviarPedido(), "bloqueada");

  await entrar("dueno@rap.demo");
  await rechaza(() => api.cartera(), "sin_permiso");
  await rechaza(() => api.ponerDescuento(5), "sin_permiso");
  assert.equal((await api.pedido(pedido.id)).tomadoPor, "Luis Almonte");
});

test("el vendedor ve la ficha, edita el contacto y registra un cliente nuevo", async () => {
  await entrar("vendedor@lcdc.demo");
  const ficha = await api.fichaCliente("rap");
  assert.equal(ficha.tienda.rnc, "1-31-48207-5");
  assert.equal(ficha.usuarios.length, 2);
  assert.ok(ficha.pedidos.length > 0 && ficha.frecuentes.length > 0);
  await rechaza(() => api.editarCliente("rap", { telefono: "123", contacto: "x", nota: "" }), "invalido");
  const editada = await api.editarCliente("rap", { telefono: "809-555-0199", contacto: "Ramón R.", nota: "Prefiere visita los martes" });
  assert.equal(editada.tienda.telefono, "809-555-0199");
  assert.equal(editada.nota, "Prefiere visita los martes");

  const datos = { rnc: "131999888", nombre: "Repuestos La Fuente", ciudad: "Moca", direccion: "Calle Duarte 10", contacto: "Pedro Gil", telefono: "8095550111" };
  await rechaza(() => api.registrarCliente({ ...datos, rnc: "12" }), "invalido");
  const nuevo = await api.registrarCliente(datos);
  assert.equal(nuevo.estado, "pendiente");
  assert.equal((await api.cartera()).length, 4);
  await rechaza(() => api.registrarCliente(datos), "invalido");
  await api.atender(nuevo.id);
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  await api.ponerEnCarrito(piezas[0].codigo, 1);
  await rechaza(() => api.enviarPedido(), "sin_permiso");
  await rechaza(() => api.fichaCliente("kyp"), "sin_permiso");
  await rechaza(() => api.registrarDemanda({ tiendaId: "rap", texto: "", cantidad: 1 }), "invalido");
  await api.registrarDemanda({ tiendaId: "rap", texto: "Bomba de agua Sonata 2015", cantidad: 2 });
  assert.equal((await api.resumenVendedor()).demanda[0].tienda, "Repuestos Rap");
});

test("el dueño agrega y quita usuarios de su tienda", async () => {
  await entrar("compras@rap.demo");
  await rechaza(() => api.agregarUsuario({ nombre: "Ana Pérez", usuario: "ana@rap.demo", rol: "tienda-comprador" }), "sin_permiso");
  await entrar("dueno@rap.demo");
  await rechaza(() => api.agregarUsuario({ nombre: "Ana Pérez", usuario: "no-es-correo", rol: "tienda-comprador" }), "invalido");
  assert.equal((await api.agregarUsuario({ nombre: "Ana Pérez", usuario: "ana@rap.demo", rol: "tienda-comprador" })).length, 3);
  await rechaza(() => api.agregarUsuario({ nombre: "Ana Pérez", usuario: "ana@rap.demo", rol: "tienda-comprador" }), "invalido");
  assert.equal((await entrar("ana@rap.demo")).tienda.id, "rap");
  await rechaza(() => api.pagar({ metodo: "tarjeta", facturas: ["B0100017904"], monto: 1, tarjeta: "4242424242424242" }), "sin_permiso");
  await entrar("dueno@rap.demo");
  await rechaza(() => api.quitarUsuario("dueno@rap.demo"), "invalido");
  assert.equal((await api.quitarUsuario("ana@rap.demo")).length, 2);
  await rechaza(() => entrar("ana@rap.demo"), "credenciales");
});

test("la tienda de contado paga el pedido y pasa a aprobado", async () => {
  await entrar("dueno@kyp.demo");
  const { piezas } = await api.buscarPiezas({ soloDisponibles: true });
  await api.ponerEnCarrito(piezas[0].codigo, 2);
  const pedido = await api.enviarPedido();
  assert.equal(pedido.estado, "recibido");
  assert.ok(pedido.factura);
  const credito = await api.credito();
  assert.equal(credito.usado, pedido.total);
  const pago = await api.pagar({ metodo: "tarjeta", facturas: [pedido.factura!], monto: pedido.total, tarjeta: "4242424242424242" });
  assert.equal(pago.estado, "aprobado");
  assert.equal((await api.pedido(pedido.id)).estado, "aprobado");
  assert.equal((await api.credito()).usado, 0);
});

test("los datos de una tienda no se mezclan con los de otra", async () => {
  await entrar("dueno@rap.demo");
  const { piezas } = await api.buscarPiezas({});
  await api.ponerEnCarrito(piezas[0].codigo, 3);
  await entrar("dueno@kyp.demo");
  assert.equal((await api.carrito()).lineas.length, 0);
  assert.ok((await api.pedidos()).every((p) => p.tienda === "Repuestos KyP"));
  await entrar("dueno@rap.demo");
  assert.equal((await api.carrito()).lineas.length, 1);
});
