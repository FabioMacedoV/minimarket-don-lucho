/** Zona horaria del negocio; coincide con la que usa la API para filtrar por día. */
export const ZONA_HORARIA = 'America/Lima';

function partes(fecha: Date, opciones: Intl.DateTimeFormatOptions): Record<string, string> {
  const formato = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_HORARIA, ...opciones });
  const resultado: Record<string, string> = {};
  for (const parte of formato.formatToParts(fecha)) {
    resultado[parte.type] = parte.value;
  }
  return resultado;
}

/** Día actual del negocio en formato AAAA-MM-DD (el que acepta la API). */
export function hoyEnLima(ahora: Date = new Date()): string {
  const p = partes(ahora, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${p['year']}-${p['month']}-${p['day']}`;
}

/** "28/10/2026 22:30", en hora del negocio. */
export function formatearFechaHora(fecha: Date): string {
  const p = partes(fecha, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${p['day']}/${p['month']}/${p['year']} ${p['hour']}:${p['minute']}`;
}

/** "2026-10-28" → "28/10/2026" */
export function formatearDia(dia: string): string {
  const [anio, mes, diaDelMes] = dia.split('-');
  return `${diaDelMes}/${mes}/${anio}`;
}
