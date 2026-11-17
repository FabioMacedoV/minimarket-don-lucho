import { ReglaNegocioError } from './regla-negocio.error.js';

/** Mayor monto representable en las columnas numeric(12,2) de la base de datos. */
export const MONTO_MAXIMO_CENTIMOS = 99_999_999_999_99;

/**
 * Convierte un monto en texto o número ("19.99", 2) a céntimos enteros, sin pasar por
 * aritmética de punto flotante. Acepta hasta dos decimales y rechaza negativos.
 */
export function aCentimos(
  monto: string | number,
  campo = 'El precio',
  maximo = 9_999_999_999, // numeric(10,2)
): number {
  const texto = String(monto).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    throw new ReglaNegocioError(
      `${campo} debe ser un número no negativo con hasta dos decimales`,
    );
  }
  const [entero, decimales = ''] = texto.split('.');
  const centimos = Number(entero) * 100 + Number(decimales.padEnd(2, '0'));
  if (centimos > maximo) {
    throw new ReglaNegocioError(`${campo} supera el máximo permitido`);
  }
  return centimos;
}

/** 1999 → "19.99" */
export function deCentimos(centimos: number): string {
  return (centimos / 100).toFixed(2);
}
