import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Días que cubre el resumen por defecto (dos semanas, incluido hoy). */
export const DIAS_RESUMEN_POR_DEFECTO = 14;

/** Parámetros de `GET /api/reportes/ventas`. */
export class ResumenVentasQuery {
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt({ message: 'Los días deben ser un número entero' })
  @Min(7, { message: 'El resumen cubre como mínimo 7 días' })
  @Max(90, { message: 'El resumen cubre como máximo 90 días' })
  dias?: number;
}
