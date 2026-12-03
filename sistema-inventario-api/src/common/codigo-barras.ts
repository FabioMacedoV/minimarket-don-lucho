/**
 * Utilidades de códigos de producto.
 * - Códigos de barras GS1 (EAN-8, UPC-A, EAN-13, GTIN-14): se valida su dígito verificador
 *   para detectar números mal escaneados o mal tecleados.
 * - Códigos internos (`BEB-007`): para productos sin código de barras (a granel, propios).
 */

/** Longitudes de los códigos GTIN que se reconocen como código de barras. */
export const LONGITUDES_GTIN: readonly number[] = [8, 12, 13, 14];

/** Prefijo de los códigos internos de productos sin categoría. */
export const PREFIJO_SIN_CATEGORIA = 'INT';

/**
 * @param codigo Texto ya recortado.
 * @returns `true` si tiene la forma de un código de barras GTIN (solo dígitos, 8/12/13/14).
 */
export function esCodigoDeBarras(codigo: string): boolean {
  return /^\d+$/.test(codigo) && LONGITUDES_GTIN.includes(codigo.length);
}

/**
 * Comprueba el dígito verificador GS1 (módulo 10, pesos 3 y 1 desde la derecha).
 * @param codigo Código GTIN de solo dígitos.
 * @returns `true` si el último dígito coincide con el calculado.
 */
export function digitoVerificadorValido(codigo: string): boolean {
  const digitos = [...codigo].map(Number);
  const verificador = digitos.pop()!;
  const suma = digitos
    .reverse()
    .reduce((total, digito, i) => total + digito * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === verificador;
}

/**
 * Prefijo de 3 letras para el código interno, a partir del nombre de la categoría:
 * "Bebidas" → BEB, "Lácteos" → LAC, sin categoría → INT.
 * @param nombreCategoria Nombre de la categoría o `null`.
 */
export function prefijoCodigoInterno(nombreCategoria: string | null): string {
  const letras = (nombreCategoria ?? '')
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();
  return letras.length >= 3 ? letras.slice(0, 3) : PREFIJO_SIN_CATEGORIA;
}

/**
 * @param prefijo Prefijo de 3 letras.
 * @param numero Correlativo (1 en adelante).
 * @returns Código interno con al menos 3 dígitos: `BEB-007`.
 */
export function formatearCodigoInterno(
  prefijo: string,
  numero: number,
): string {
  return `${prefijo}-${String(numero).padStart(3, '0')}`;
}
