export function dinero(n: number, decimales = false): string {
  const tieneCentavos = Math.round(n * 100) % 100 !== 0;
  const d = decimales || tieneCentavos ? 2 : 0;
  const [entero, frac] = Math.abs(n).toFixed(d).split(".");
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 ? "-" : ""}RD$ ${miles}${frac ? "." + frac : ""}`;
}

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function hora(iso: string): string {
  const f = new Date(iso);
  const h = f.getHours();
  const m = String(f.getMinutes()).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "a.m." : "p.m."}`;
}

export function fechaCorta(iso: string): string {
  const f = new Date(iso);
  return `${DIAS[f.getDay()]} ${f.getDate()} ${MESES[f.getMonth()]}`;
}

export function fechaHora(iso: string): string {
  return `${fechaCorta(iso)} · ${hora(iso)}`;
}

export function fueraDeHorario(iso: string): boolean {
  const h = new Date(iso).getHours();
  return h < 8 || h >= 18;
}

export function saludo(): string {
  const h = new Date().getHours();
  return h < 12 ? "Buenos días," : h < 19 ? "Buenas tardes," : "Buenas noches,";
}

export function diasDesde(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}
