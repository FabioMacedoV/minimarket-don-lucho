/**
 * Convierte un monto en texto o número ("19.99", 2) a céntimos enteros, sin aritmética de
 * punto flotante. Acepta hasta dos decimales y rechaza negativos.
 */
export function aCentimos(monto: string | number): number {
  const texto = String(monto).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    throw new Error(`Monto inválido: "${texto}"`);
  }
  const [entero, decimales = ''] = texto.split('.');
  return Number(entero) * 100 + Number(decimales.padEnd(2, '0'));
}

/** 1999 → "19.99" */
export function deCentimos(centimos: number): string {
  return (centimos / 100).toFixed(2);
}

/** 123456 → "S/ 1,234.56" */
export function formatearSoles(centimos: number): string {
  const [entero, decimales] = deCentimos(centimos).split('.');
  return `S/ ${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimales}`;
}
