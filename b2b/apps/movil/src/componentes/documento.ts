import * as Print from "expo-print";
import type { Factura, Tienda } from "@/api";
import { dinero, fechaCorta } from "@/tema/formato";

const estilo = `
  body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#111;margin:36px;font-size:13px}
  h1{font-size:22px;margin:0}
  .marca{color:#ED1821;font-weight:800;letter-spacing:2px;font-size:11px}
  .cab{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:18px}
  table{width:100%;border-collapse:collapse;margin-top:14px}
  th{text-align:left;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:#545454;border-bottom:1.5px solid #111;padding:6px 4px}
  td{padding:8px 4px;border-bottom:1px solid #E0E0E0}
  td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
  .total td{font-weight:800;font-size:15px;border-bottom:0}
  .pie{margin-top:28px;color:#545454;font-size:11px}
`;

const cabecera = (titulo: string, t: Tienda) => `
  <div class="cab">
    <div><div class="marca">LCDC AUTOPARTES</div><h1>${titulo}</h1><div>por La Casa del Colt</div></div>
    <div style="text-align:right"><b>${t.razonSocial}</b><br>RNC ${t.rnc}<br>Cliente ${t.cliente}<br>${t.direccion}</div>
  </div>`;

const estados: Record<Factura["estado"], string> = { pendiente: "Pendiente", vencida: "Vencida", pagada: "Pagada" };

export function imprimirFactura(f: Factura, t: Tienda) {
  const nota = f.tipo === "nota_credito";
  const html = `<html><head><meta charset="utf-8"><style>${estilo}</style></head><body>
    ${cabecera(nota ? `Nota de crédito ${f.numero}` : `Factura ${f.numero}`, t)}
    <table>
      <tr><th>Concepto</th><th class="n">Valor</th></tr>
      <tr><td>Fecha de emisión</td><td class="n">${fechaCorta(f.fecha)}</td></tr>
      ${nota ? "" : `<tr><td>Vence</td><td class="n">${fechaCorta(f.vence)}</td></tr>`}
      ${f.pedido ? `<tr><td>Pedido</td><td class="n">${f.pedido}</td></tr>` : ""}
      <tr><td>Estado</td><td class="n">${estados[f.estado]}</td></tr>
      <tr><td>Monto</td><td class="n">${dinero(f.monto, true)}</td></tr>
      <tr class="total"><td>Saldo pendiente</td><td class="n">${dinero(f.saldo, true)}</td></tr>
    </table>
    <p class="pie">Documento generado desde la app de LCDC Autopartes. Los montos incluyen ITBIS.</p>
  </body></html>`;
  return Print.printAsync({ html });
}

export function imprimirEstadoDeCuenta(facturas: Factura[], t: Tienda) {
  const saldo = facturas.reduce((a, f) => a + f.saldo, 0);
  const vencido = facturas.filter((f) => f.estado === "vencida").reduce((a, f) => a + f.saldo, 0);
  const filas = facturas
    .map((f) => `<tr><td>${f.numero}</td><td>${fechaCorta(f.fecha)}</td><td>${f.tipo === "nota_credito" ? "" : fechaCorta(f.vence)}</td><td>${estados[f.estado]}</td><td class="n">${dinero(f.monto, true)}</td><td class="n">${dinero(f.saldo, true)}</td></tr>`)
    .join("");
  const html = `<html><head><meta charset="utf-8"><style>${estilo}</style></head><body>
    ${cabecera("Estado de cuenta", t)}
    <div>Al ${fechaCorta(new Date().toISOString())}</div>
    <table>
      <tr><th>Documento</th><th>Emitida</th><th>Vence</th><th>Estado</th><th class="n">Monto</th><th class="n">Saldo</th></tr>
      ${filas}
      <tr class="total"><td colspan="5">Saldo total</td><td class="n">${dinero(saldo, true)}</td></tr>
      <tr class="total"><td colspan="5">De ese saldo, vencido</td><td class="n">${dinero(vencido, true)}</td></tr>
    </table>
    <p class="pie">Documento generado desde la app de LCDC Autopartes. Los montos incluyen ITBIS.</p>
  </body></html>`;
  return Print.printAsync({ html });
}
