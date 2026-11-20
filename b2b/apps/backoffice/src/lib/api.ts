import type { DemandaNoAtendida, EstadoPedido, Pedido, Regla } from "./contrato";

export const FUENTE = process.env.NEXT_PUBLIC_FUENTE === "api" ? "api" : "demo";
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";

async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: { "Content-Type": "application/json", ...opciones?.headers },
  });
  if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status} en ${ruta}`);
  return respuesta.json() as Promise<T>;
}

export const api = {
  pedidos: () => pedir<Pedido[]>("/v1/bo/pedidos"),
  cambiarEstado: (id: string, estado: EstadoPedido, motivo?: string) =>
    pedir<Pedido>(`/v1/bo/pedidos/${encodeURIComponent(id)}/estado`, {
      method: "POST",
      body: JSON.stringify({ estado, motivo: motivo ?? null }),
    }),
  reglas: () => pedir<Regla[]>("/v1/bo/reglas"),
  cambiarRegla: (clave: string, valor: string) =>
    pedir<Regla>(`/v1/bo/reglas/${encodeURIComponent(clave)}`, { method: "PUT", body: JSON.stringify({ valor }) }),
  demanda: () => pedir<DemandaNoAtendida[]>("/v1/bo/demanda-no-atendida"),
};
