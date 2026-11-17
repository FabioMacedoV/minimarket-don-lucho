import { ZONA_HORARIA } from '../common/zona-horaria.js';

/**
 * Agrega a `condiciones` el filtro por día local del negocio sobre una columna timestamptz.
 * `parametro` registra un valor y devuelve su marcador ($1, $2, ...).
 */
export function agregarFiltroPorDia(
  columna: string,
  rango: { desde?: string; hasta?: string },
  condiciones: string[],
  parametro: (valor: unknown) => string,
): void {
  const diaLocal = () =>
    `(${columna} AT TIME ZONE ${parametro(ZONA_HORARIA)})::date`;
  if (rango.desde) {
    condiciones.push(`${diaLocal()} >= ${parametro(rango.desde)}::date`);
  }
  if (rango.hasta) {
    condiciones.push(`${diaLocal()} <= ${parametro(rango.hasta)}::date`);
  }
}
