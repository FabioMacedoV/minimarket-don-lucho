import { IsISO8601, IsOptional, Matches } from 'class-validator';
import { ReglaNegocioError } from './regla-negocio.error.js';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Filtro por días locales del negocio (ver `zona-horaria.ts`), ambos extremos inclusive. */
export class RangoFechasQuery {
  @IsOptional()
  @Matches(SOLO_FECHA, { message: 'desde debe tener el formato AAAA-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'desde no es una fecha válida' })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: 'hasta debe tener el formato AAAA-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'hasta no es una fecha válida' })
  hasta?: string;
}

/**
 * Comprueba que el rango sea coherente.
 * @param rango Fechas AAAA-MM-DD ya validadas por formato.
 * @throws {ReglaNegocioError} Si `desde` es posterior a `hasta`.
 */
export function validarRangoFechas(rango: {
  desde?: string;
  hasta?: string;
}): void {
  if (rango.desde && rango.hasta && rango.desde > rango.hasta) {
    throw new ReglaNegocioError(
      'La fecha "desde" no puede ser posterior a "hasta"',
    );
  }
}
