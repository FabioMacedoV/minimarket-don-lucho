import { deCentimos, MONTO_MAXIMO_CENTIMOS } from '../common/dinero.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { MovimientoInventario } from '../inventario/movimiento-inventario.js';
import type { Producto } from '../productos/producto.js';
import { DetalleVenta, type FilaDetalleVenta } from './detalle-venta.js';

/** Fila tal como la devuelve `pg`. */
export interface FilaVenta {
  id: number;
  fecha: Date;
  total: string;
}

/**
 * Una venta se compone de uno o más detalles (composición): los detalles no existen fuera
 * de ella. Es la venta la que coordina cada producto: comprueba que se pueda vender,
 * descuenta su stock y congela el precio del momento.
 */
export class Venta {
  private _id?: number;
  private _fecha?: Date;
  private readonly _detalles: DetalleVenta[] = [];

  /**
   * Reconstruye una venta ya guardada con sus detalles.
   * @param fila Fila de `ventas`.
   * @param filasDetalle Filas de `detalles_ventas` de esa venta.
   */
  static desdeFilas(fila: FilaVenta, filasDetalle: FilaDetalleVenta[]): Venta {
    const venta = new Venta();
    venta._id = fila.id;
    venta._fecha = fila.fecha;
    for (const f of filasDetalle) {
      venta._detalles.push(DetalleVenta.desdeFila(f));
    }
    return venta;
  }

  get id(): number | undefined {
    return this._id;
  }

  get fecha(): Date | undefined {
    return this._fecha;
  }

  get detalles(): readonly DetalleVenta[] {
    return [...this._detalles];
  }

  /** Suma de cantidad × precio vendido de cada detalle, en céntimos enteros. */
  get totalCentimos(): number {
    return this._detalles.reduce((suma, d) => suma + d.subtotalCentimos, 0);
  }

  get total(): string {
    return deCentimos(this.totalCentimos);
  }

  get cantidadArticulos(): number {
    return this._detalles.reduce((suma, d) => suma + d.cantidad, 0);
  }

  /**
   * Agrega un producto a la venta y descuenta su stock (en memoria; el guardado lo hace el
   * repositorio). El precio queda congelado en el detalle. Si algo falla, la venta y el
   * producto quedan sin cambios.
   */
  agregarProducto(producto: Producto, cantidad: number): DetalleVenta {
    if (this._id !== undefined) {
      throw new ReglaNegocioError(
        'No se puede modificar una venta ya registrada',
      );
    }
    if (producto.id === undefined) {
      throw new ReglaNegocioError('El producto no está registrado');
    }
    if (!producto.activo) {
      throw new ReglaNegocioError(
        `El producto "${producto.nombre}" está desactivado`,
      );
    }
    if (this._detalles.some((d) => d.productoId === producto.id)) {
      throw new ReglaNegocioError(
        `El producto "${producto.nombre}" ya está en la venta; suma sus cantidades en una sola línea`,
      );
    }

    // Se construye primero el detalle (valida la cantidad) y luego se descuenta el stock.
    const detalle = new DetalleVenta({
      productoId: producto.id,
      cantidad,
      precioVendido: producto.precio,
      productoCodigo: producto.codigo,
      productoNombre: producto.nombre,
    });
    if (this.totalCentimos + detalle.subtotalCentimos > MONTO_MAXIMO_CENTIMOS) {
      throw new ReglaNegocioError(
        'El total de la venta supera el máximo permitido',
      );
    }
    producto.descontarStock(cantidad);
    this._detalles.push(detalle);
    return detalle;
  }

  /** Una venta registrada debe tener al menos un producto. */
  validarCompleta(): void {
    if (this._detalles.length === 0) {
      throw new ReglaNegocioError('La venta debe incluir al menos un producto');
    }
  }

  /** Movimientos SALIDA que esta venta produce en el inventario, uno por detalle. */
  movimientosDeSalida(): MovimientoInventario[] {
    if (this._id === undefined) {
      throw new ReglaNegocioError(
        'La venta debe guardarse antes de generar sus movimientos',
      );
    }
    return this._detalles.map((d) =>
      MovimientoInventario.salida(d.productoId, d.cantidad, this._id!),
    );
  }

  /** Registra los datos que asigna la base de datos al guardar; solo se permite una vez. */
  confirmarGuardado(id: number, fecha: Date): void {
    if (this._id !== undefined) {
      throw new ReglaNegocioError('La venta ya fue registrada');
    }
    this._id = id;
    this._fecha = fecha;
  }

  /** @returns La forma pública de la venta en la API. */
  toJSON() {
    return {
      id: this._id,
      fecha: this._fecha,
      total: this.total,
      cantidadArticulos: this.cantidadArticulos,
      detalles: this._detalles,
    };
  }
}
