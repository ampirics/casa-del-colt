import type { PedidoBO, Relacion, Relacionados, ReglaBO } from "./mayoreo";

export const UMBRAL_RELACIONADOS = 50;
export const MINIMO_EN_COMUN = 2;

export function umbralRelacionados(reglas: ReglaBO[]) {
  const regla = reglas.find((r) => r.clave === "productos_relacionados");
  return regla?.dias ?? regla?.numero?.por_defecto ?? UMBRAL_RELACIONADOS;
}

export function relacionadosActivos(reglas: ReglaBO[]) {
  const regla = reglas.find((r) => r.clave === "productos_relacionados");
  return !regla || regla.valor === "on";
}

export function calcularRelacionados(pedidos: PedidoBO[], umbral: number, calculado: string): Relacionados {
  const validos = pedidos.filter((p) => p.estado !== "rechazado");
  const veces = new Map<string, number>();
  const juntos = new Map<string, Map<string, number>>();
  for (const p of validos) {
    const codigos = [...new Set(p.lineas.map((l) => l.pieza.codigo))];
    for (const a of codigos) {
      veces.set(a, (veces.get(a) ?? 0) + 1);
      let fila = juntos.get(a);
      if (!fila) juntos.set(a, (fila = new Map()));
      for (const b of codigos) if (b !== a) fila.set(b, (fila.get(b) ?? 0) + 1);
    }
  }
  const por_pieza: Record<string, Relacion[]> = {};
  let total = 0;
  for (const [a, fila] of juntos) {
    const de = veces.get(a) ?? 0;
    const relaciones = [...fila.entries()]
      .map(([codigo, n]) => ({ codigo, juntos: n, de, pct: (n / de) * 100 }))
      .filter((r) => r.juntos >= MINIMO_EN_COMUN && r.pct >= umbral)
      .sort((x, y) => y.pct - x.pct || y.juntos - x.juntos || x.codigo.localeCompare(y.codigo));
    if (!relaciones.length) continue;
    por_pieza[a] = relaciones;
    total += relaciones.length;
  }
  return { umbral, calculado, pedidos: validos.length, total, piezas: Object.keys(por_pieza).length, por_pieza };
}
