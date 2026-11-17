import { ReglaNegocioError } from '../common/regla-negocio.error.js';

/** Tipos de movimiento permitidos (coinciden con el CHECK de la tabla). */
export const TIPOS_MOVIMIENTO = ['ENTRADA', 'SALIDA'] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Datos para construir un movimiento. */
export interface DatosMovimiento {
  id?: number;
  productoId: number;
  tipo: TipoMovimiento;
  cantidad: number;
  fecha?: Date;
  ventaId?: number | null;
  // Descriptores del producto, presentes solo cuando el historial los trae con un JOIN.
  productoCodigo?: string;
  productoNombre?: string;
}

/** Fila tal como la devuelve `pg`. */
export interface FilaMovimiento {
  id: number;
  id_producto: number;
  tipo: TipoMovimiento;
  cantidad: number;
  fecha: Date;
  id_venta: number | null;
  producto_codigo?: string;
  producto_nombre?: string;
}

/**
 * Registro inmutable de una entrada o salida de mercadería.
 * Una ENTRADA nunca pertenece a una venta; una SALIDA siempre pertenece a una.
 */
export class MovimientoInventario {
  private _id?: number;
  private _fecha?: Date;
  private readonly _productoId: number;
  private readonly _tipo: TipoMovimiento;
  private readonly _cantidad: number;
  private readonly _ventaId: number | null;
  private readonly _productoCodigo?: string;
  private readonly _productoNombre?: string;

  /**
   * @throws {ReglaNegocioError} Si el tipo, producto o cantidad no son válidos, o si
   * una ENTRADA trae venta / una SALIDA no la trae.
   */
  constructor(datos: DatosMovimiento) {
    if (!TIPOS_MOVIMIENTO.includes(datos.tipo)) {
      throw new ReglaNegocioError(
        'El tipo de movimiento debe ser ENTRADA o SALIDA',
      );
    }
    if (!Number.isInteger(datos.productoId) || datos.productoId <= 0) {
      throw new ReglaNegocioError(
        'El movimiento debe indicar un producto válido',
      );
    }
    if (!Number.isInteger(datos.cantidad) || datos.cantidad <= 0) {
      throw new ReglaNegocioError(
        'La cantidad debe ser un número entero mayor que cero',
      );
    }
    const ventaId = datos.ventaId ?? null;
    if (datos.tipo === 'ENTRADA' && ventaId !== null) {
      throw new ReglaNegocioError(
        'Una entrada de mercadería no puede estar ligada a una venta',
      );
    }
    if (datos.tipo === 'SALIDA' && ventaId === null) {
      throw new ReglaNegocioError('Una salida debe estar ligada a una venta');
    }

    this._id = datos.id;
    this._fecha = datos.fecha;
    this._productoId = datos.productoId;
    this._tipo = datos.tipo;
    this._cantidad = datos.cantidad;
    this._ventaId = ventaId;
    this._productoCodigo = datos.productoCodigo;
    this._productoNombre = datos.productoNombre;
  }

  /** Crea una ENTRADA de mercadería (sin venta). */
  static entrada(productoId: number, cantidad: number): MovimientoInventario {
    return new MovimientoInventario({ productoId, tipo: 'ENTRADA', cantidad });
  }

  /** Crea una SALIDA ligada a la venta que la origina. */
  static salida(
    productoId: number,
    cantidad: number,
    ventaId: number,
  ): MovimientoInventario {
    return new MovimientoInventario({
      productoId,
      tipo: 'SALIDA',
      cantidad,
      ventaId,
    });
  }

  /** Reconstruye el movimiento desde una fila de `movimientos_inventario`. */
  static desdeFila(fila: FilaMovimiento): MovimientoInventario {
    return new MovimientoInventario({
      id: fila.id,
      productoId: fila.id_producto,
      tipo: fila.tipo,
      cantidad: fila.cantidad,
      fecha: fila.fecha,
      ventaId: fila.id_venta,
      productoCodigo: fila.producto_codigo,
      productoNombre: fila.producto_nombre,
    });
  }

  get id(): number | undefined {
    return this._id;
  }

  get productoId(): number {
    return this._productoId;
  }

  get tipo(): TipoMovimiento {
    return this._tipo;
  }

  get cantidad(): number {
    return this._cantidad;
  }

  get fecha(): Date | undefined {
    return this._fecha;
  }

  get ventaId(): number | null {
    return this._ventaId;
  }

  esEntrada(): boolean {
    return this._tipo === 'ENTRADA';
  }

  esSalida(): boolean {
    return this._tipo === 'SALIDA';
  }

  /** Variación que este movimiento produce en el stock: +cantidad o -cantidad. */
  efectoEnStock(): number {
    return this.esEntrada() ? this._cantidad : -this._cantidad;
  }

  /** Registra los datos que asigna la base de datos al guardar; solo se permite una vez. */
  confirmarGuardado(id: number, fecha: Date): void {
    if (this._id !== undefined) {
      throw new ReglaNegocioError('El movimiento ya fue guardado');
    }
    this._id = id;
    this._fecha = fecha;
  }

  /** @returns La forma pública del movimiento en la API. */
  toJSON() {
    return {
      id: this._id,
      productoId: this._productoId,
      productoCodigo: this._productoCodigo,
      productoNombre: this._productoNombre,
      tipo: this._tipo,
      cantidad: this._cantidad,
      fecha: this._fecha,
      ventaId: this._ventaId,
    };
  }
}
