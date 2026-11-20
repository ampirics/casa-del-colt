export type Intencion = { tipo: "debo" | "pedido" | "falta" | "repetir" | "vendedor" | "saludo" | "gracias" | "ayuda" } | { tipo: "buscar"; q: string };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const relleno = new Set("a al algo alguna alguno ahi busca buscame buscar busco catalogo cual cuales cuanto cuesta cuestan dame de del disponible disponibles el en es esta existencia favor hay la las lo los me mi muestrame necesito para pieza piezas por precio precios puedes que quiero repuesto repuestos si tendras tiene tienen tienes un una unas unos vale valen ver y".split(" "));

export function intencion(texto: string): Intencion {
  const t = norm(texto).replace(/[¿?¡!.,;:«»"]/g, " ").replace(/\s+/g, " ").trim();
  const tiene = (...palabras: string[]) => palabras.some((p) => new RegExp(`\\b${p}`).test(t));
  if (!t) return { tipo: "ayuda" };
  if (tiene("repetir", "repite", "repiteme", "lo mismo", "mismo pedido")) return { tipo: "repetir" };
  if (tiene("falta", "faltan", "siempre", "frecuente", "suelo", "sueles", "reponer")) return { tipo: "falta" };
  if (tiene("debo", "deuda", "saldo", "credito", "factura", "vencid", "pagar", "pago", "balance", "limite")) return { tipo: "debo" };
  if (tiene("donde va", "mi pedido", "mis pedidos", "pedido", "orden", "despacho", "despach", "llega", "entrega", "envio")) return { tipo: "pedido" };
  if (tiene("vendedor", "vendedora", "asesor", "telefono", "llamar", "contacto", "humano", "persona")) return { tipo: "vendedor" };
  if (tiene("gracias", "perfecto", "listo", "ok$", "okay")) return { tipo: "gracias" };
  if (/^(hola|buenas|buenos dias|buen dia|saludos|hey|que tal)\b/.test(t) && t.split(" ").length <= 4) return { tipo: "saludo" };
  if (tiene("ayuda", "que puedes", "que haces", "como funciona")) return { tipo: "ayuda" };
  const q = t
    .split(" ")
    .filter((p) => !relleno.has(p))
    .join(" ");
  return q || /\bbusc/.test(t) ? { tipo: "buscar", q } : { tipo: "ayuda" };
}
