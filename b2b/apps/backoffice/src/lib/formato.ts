const DESFASE_RD_MS = -4 * 60 * 60 * 1000;

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const numero = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const numeroDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function cifra(valor: number) {
  return numero.format(valor);
}

export function monto(valor: number, decimales: "auto" | "siempre" = "auto") {
  const redondo = Math.round(valor * 100) / 100;
  if (decimales === "siempre" || !Number.isInteger(redondo)) return numeroDecimal.format(redondo);
  return numero.format(redondo);
}

export function rd(valor: number, decimales: "auto" | "siempre" = "auto") {
  return `RD$ ${monto(valor, decimales)}`;
}

export function compacto(valor: number) {
  if (valor >= 1_000_000) return `${(valor / 1_000_000).toFixed(1).replace(/\.0$/, "")} M`;
  if (valor >= 1000) return `${Math.round(valor / 1000)}k`;
  return numero.format(valor);
}

export function porcentaje(valor: number) {
  return `${Math.round(valor)} %`;
}

function partes(iso: string) {
  const fecha = new Date(new Date(iso).getTime() + DESFASE_RD_MS);
  return {
    anio: fecha.getUTCFullYear(),
    mes: fecha.getUTCMonth(),
    dia: fecha.getUTCDate(),
    semana: fecha.getUTCDay(),
    hora: fecha.getUTCHours(),
    minuto: fecha.getUTCMinutes(),
    segundo: fecha.getUTCSeconds(),
  };
}

export function horaLocal(iso: string) {
  return partes(iso).hora;
}

export function hora(iso: string) {
  const { hora: h, minuto } = partes(iso);
  const sufijo = h >= 12 ? "p.m." : "a.m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(minuto).padStart(2, "0")} ${sufijo}`;
}

export function horaExacta(iso: string) {
  const { hora: h, minuto, segundo } = partes(iso);
  return [h, minuto, segundo].map((v) => String(v).padStart(2, "0")).join(":");
}

export function etiquetaHora(h: number) {
  if (h === 0) return "12a";
  if (h === 12) return "12p";
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

function claveDia(iso: string) {
  const { anio, mes, dia } = partes(iso);
  return Date.UTC(anio, mes, dia);
}

export function diasEntre(desde: string, hasta: string) {
  return Math.round((claveDia(hasta) - claveDia(desde)) / 86_400_000);
}

export function mismoMes(a: string, b: string) {
  const x = partes(a);
  const y = partes(b);
  return x.anio === y.anio && x.mes === y.mes;
}

export function diaDelMes(iso: string) {
  return partes(iso).dia;
}

export function fechaCorta(iso: string) {
  const { dia, mes } = partes(iso);
  return `${dia} ${MESES[mes]}`;
}

export function fechaNumerica(iso: string) {
  const { dia, mes, anio } = partes(iso);
  return `${String(dia).padStart(2, "0")}/${String(mes + 1).padStart(2, "0")}/${anio}`;
}

export function fechaLarga(iso: string) {
  const { semana, dia, mes } = partes(iso);
  const nombre = DIAS_LARGOS[semana];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${dia} de ${MESES_LARGOS[mes]}`;
}

export function diaSemana(iso: string) {
  return DIAS_LARGOS[partes(iso).semana];
}

export function mesLargo(iso: string) {
  const { mes, anio } = partes(iso);
  return `${MESES_LARGOS[mes].charAt(0).toUpperCase()}${MESES_LARGOS[mes].slice(1)} ${anio}`;
}

export function cuando(iso: string, ahora: string) {
  const dias = diasEntre(iso, ahora);
  if (dias === 0) return hora(iso);
  if (dias === 1) return `Ayer ${hora(iso)}`;
  if (dias < 7) return `${DIAS[partes(iso).semana]} ${hora(iso)}`;
  return fechaCorta(iso);
}

export function cuandoDia(iso: string, ahora: string) {
  const dias = diasEntre(iso, ahora);
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Ayer";
  if (dias < 7) return DIAS[partes(iso).semana];
  return fechaCorta(iso);
}

export function saludo(iso: string) {
  const h = horaLocal(iso);
  if (h < 12) return "Buenos días";
  if (h < 19) return "Buenas tardes";
  return "Buenas noches";
}

export function fueraDeHorario(iso: string) {
  const h = horaLocal(iso);
  return h < 7 || h >= 19;
}

export function inicioDelDia(iso: string) {
  const { anio, mes, dia } = partes(iso);
  return new Date(Date.UTC(anio, mes, dia) - DESFASE_RD_MS).toISOString();
}

export function fechaAIso(fecha: string) {
  return new Date(`${fecha}T12:00:00-04:00`).toISOString();
}

export function sumarMinutos(iso: string, minutos: number) {
  return new Date(new Date(iso).getTime() + minutos * 60_000).toISOString();
}

export function aIsoRD(fecha: string) {
  return new Date(`${fecha}-04:00`).toISOString();
}
