// Formato de numeros y moneda para el panel de indicadores.

const CODIGOS_INTL = new Set(["CLP", "USD", "EUR"]);

/** "UF" no es un codigo ISO valido para Intl.NumberFormat: se formatea aparte. */
export function formatoMoneda(valor: number, moneda: string): string {
  if (CODIGOS_INTL.has(moneda)) {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: moneda,
      maximumFractionDigits: moneda === "CLP" ? 0 : 2,
    }).format(valor);
  }
  return `${valor.toLocaleString("es-CL", { maximumFractionDigits: 2 })} ${moneda}`;
}

/** 1284 -> "1.284" ; 12900 -> "12,9 mil" ; 4200000 -> "4,2 M". */
export function formatoCompacto(valor: number): string {
  const abs = Math.abs(valor);
  if (abs < 1000) return valor.toLocaleString("es-CL");
  if (abs < 1_000_000) return `${(valor / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} mil`;
  return `${(valor / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} M`;
}

export function formatoPorcentaje(valor: number): string {
  return `${valor.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`;
}

const MESES = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

export function nombreMes(ano: number, mes: number): string {
  return `${MESES[mes - 1]} ${ano}`;
}

/** "2026-01-06" -> "6 Ene": etiqueta corta para el grafico semanal. */
export function nombreSemana(inicioSemanaIso: string): string {
  const [, mesStr, diaStr] = inicioSemanaIso.split("-");
  const dia = Number(diaStr);
  const mes = Number(mesStr);
  return `${dia} ${MESES[mes - 1]}`;
}

/** "AAAA-MM-DD" de hace N dias, en hora local. */
export function fechaHaceDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.toISOString().slice(0, 10);
}

export function inicioDeAno(): string {
  return `${new Date().getFullYear()}-01-01`;
}
