import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Longitudes GS1 que se reconocen como código de barras: EAN-8, UPC-A, EAN-13, GTIN-14. */
const LONGITUDES_GTIN = [8, 12, 13, 14];

/** Caracteres permitidos en un código de producto (igual que en la API). */
export const PATRON_CODIGO = /^[A-Za-z0-9._-]*$/;

/** @returns `true` si el texto tiene forma de código de barras (solo dígitos, 8/12/13/14). */
export function esCodigoDeBarras(codigo: string): boolean {
  return /^\d+$/.test(codigo) && LONGITUDES_GTIN.includes(codigo.length);
}

/** Dígito verificador GS1: módulo 10 con pesos 3 y 1 desde la derecha. */
export function digitoVerificadorValido(codigo: string): boolean {
  const digitos = [...codigo].map(Number);
  const verificador = digitos.pop()!;
  const suma = digitos.reverse().reduce((t, d, i) => t + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === verificador;
}

/**
 * Validador del campo código: vacío se permite (el sistema genera uno interno);
 * si tiene forma de código de barras, su dígito verificador debe ser correcto.
 */
export const validarCodigoProducto: ValidatorFn = (
  control: AbstractControl<string>,
): ValidationErrors | null => {
  const codigo = (control.value ?? '').trim();
  if (codigo === '') return null;
  if (!PATRON_CODIGO.test(codigo)) return { caracteres: true };
  if (esCodigoDeBarras(codigo) && !digitoVerificadorValido(codigo)) return { codigoBarras: true };
  return null;
};
