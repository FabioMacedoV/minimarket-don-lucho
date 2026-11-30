import { IsInt, Min } from 'class-validator';

/** Cuerpo de `POST /api/inventario/entradas`. */
export class CrearEntradaDto {
  @IsInt({ message: 'El producto debe indicarse con su id (número entero)' })
  @Min(1, { message: 'El producto debe indicarse con su id (número entero)' })
  productoId: number;

  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad debe ser mayor que cero' })
  cantidad: number;
}
