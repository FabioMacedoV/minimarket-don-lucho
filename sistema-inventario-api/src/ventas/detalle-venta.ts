import { aCentimos, deCentimos } from '../common/dinero.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';

/** Datos para construir una línea de venta. */
export interface DatosDetalleVenta {
  id?: number;
  productoId: number;
  cantidad: number;
  /** Precio unitario congelado al momento de vender (no cambia si el catálogo cambia). */
  precioVendido: string | number;
  // Descriptores del producto, presentes solo cuando se lee con un JOIN.
  productoCodigo?: string;
  productoNombre?: string;
}

/** Fila tal como la devuelve `pg` (numeric llega como string). */
export interface FilaDetalleVenta {
  id: number;
  id_venta: number;
  id_producto: number;
  cantidad: number;
  precio_vendido: string;
  producto_codigo?: string;
  producto_nombre?: string;
}

/** Una línea de la venta: qué producto, cuántas unidades y a qué precio. Inmutable. */
export class DetalleVenta {
  private readonly _id?: number;
  private readonly _productoId: number;
  private readonly _cantidad: number;
  private readonly _precioVendidoCentimos: number;
  private readonly _productoCodigo?: string;
  private readonly _productoNombre?: string;

  /** @throws {ReglaNegocioError} Si el producto, la cantidad o el precio no son válidos. */
  constructor(datos: DatosDetalleVenta) {
    if (!Number.isInteger(datos.productoId) || datos.productoId <= 0) {
      throw new ReglaNegocioError('El detalle debe indicar un producto válido');
    }
    if (!Number.isInteger(datos.cantidad) || datos.cantidad <= 0) {
      throw new ReglaNegocioError(
        'La cantidad debe ser un número entero mayor que cero',
      );
    }
    this._id = datos.id;
    this._productoId = datos.productoId;
    this._cantidad = datos.cantidad;
    this._precioVendidoCentimos = aCentimos(
      datos.precioVendido,
      'El precio vendido',
    );
    this._productoCodigo = datos.productoCodigo;
    this._productoNombre = datos.productoNombre;
  }

  /** Reconstruye el detalle desde una fila de `detalles_ventas`. */
  static desdeFila(fila: FilaDetalleVenta): DetalleVenta {
    return new DetalleVenta({
      id: fila.id,
      productoId: fila.id_producto,
      cantidad: fila.cantidad,
      precioVendido: fila.precio_vendido,
      productoCodigo: fila.producto_codigo,
      productoNombre: fila.producto_nombre,
    });
  }

  get productoId(): number {
    return this._productoId;
  }

  get cantidad(): number {
    return this._cantidad;
  }

  get precioVendidoCentimos(): number {
    return this._precioVendidoCentimos;
  }

  get precioVendido(): string {
    return deCentimos(this._precioVendidoCentimos);
  }

  /** Cantidad × precio vendido, en céntimos enteros. */
  get subtotalCentimos(): number {
    return this._cantidad * this._precioVendidoCentimos;
  }

  get subtotal(): string {
    return deCentimos(this.subtotalCentimos);
  }

  /** @returns La forma pública del detalle en la API. */
  toJSON() {
    return {
      id: this._id,
      productoId: this._productoId,
      productoCodigo: this._productoCodigo,
      productoNombre: this._productoNombre,
      cantidad: this._cantidad,
      precioVendido: this.precioVendido,
      subtotal: this.subtotal,
    };
  }
}
