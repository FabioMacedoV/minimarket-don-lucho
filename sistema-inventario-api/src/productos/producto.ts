import { aCentimos, deCentimos } from '../common/dinero.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';

export interface DatosProducto {
  id?: number;
  codigo: string;
  nombre: string;
  precio: string | number;
  stock?: number;
  stockMinimo?: number;
  activo?: boolean;
}

/** Fila tal como la devuelve `pg` (numeric llega como string). */
export interface FilaProducto {
  id: number;
  codigo: string;
  nombre: string;
  precio: string;
  stock: number;
  stock_minimo: number;
  estado: boolean;
}

export class Producto {
  private _id?: number;
  private readonly _codigo: string;
  private _nombre: string;
  // El dinero se guarda en céntimos enteros para no usar floats.
  private _precioCentimos: number;
  private _stock: number;
  private _stockMinimo: number;
  private _activo: boolean;

  constructor(datos: DatosProducto) {
    this._id = datos.id;
    this._codigo = Producto.validarTexto(datos.codigo, 'El código', 30);
    this._nombre = Producto.validarTexto(datos.nombre, 'El nombre', 120);
    this._precioCentimos = aCentimos(datos.precio);
    this._stock = Producto.validarEnteroNoNegativo(
      datos.stock ?? 0,
      'El stock',
    );
    this._stockMinimo = Producto.validarEnteroNoNegativo(
      datos.stockMinimo ?? 0,
      'El stock mínimo',
    );
    this._activo = datos.activo ?? true;
  }

  static desdeFila(fila: FilaProducto): Producto {
    return new Producto({
      id: fila.id,
      codigo: fila.codigo,
      nombre: fila.nombre,
      precio: fila.precio,
      stock: fila.stock,
      stockMinimo: fila.stock_minimo,
      activo: fila.estado,
    });
  }

  get id(): number | undefined {
    return this._id;
  }

  get codigo(): string {
    return this._codigo;
  }

  get nombre(): string {
    return this._nombre;
  }

  /** Precio con dos decimales, ej. "2.00". */
  get precio(): string {
    return deCentimos(this._precioCentimos);
  }

  get precioCentimos(): number {
    return this._precioCentimos;
  }

  get stock(): number {
    return this._stock;
  }

  get stockMinimo(): number {
    return this._stockMinimo;
  }

  get activo(): boolean {
    return this._activo;
  }

  /** Asigna el id generado por la base de datos; solo se permite una vez. */
  asignarId(id: number): void {
    if (this._id !== undefined) {
      throw new ReglaNegocioError(
        'El producto ya tiene un identificador asignado',
      );
    }
    this._id = id;
  }

  hayStockPara(cantidad: number): boolean {
    return Producto.validarCantidad(cantidad) <= this._stock;
  }

  aumentarStock(cantidad: number): void {
    this._stock += Producto.validarCantidad(cantidad);
  }

  descontarStock(cantidad: number): void {
    Producto.validarCantidad(cantidad);
    if (!this.hayStockPara(cantidad)) {
      throw new ReglaNegocioError(
        `Stock insuficiente para "${this._nombre}": disponible ${this._stock}, solicitado ${cantidad}`,
      );
    }
    this._stock -= cantidad;
  }

  /** Alerta de reposición: stock igual o inferior al mínimo. */
  tieneStockBajo(): boolean {
    return this._stock <= this._stockMinimo;
  }

  cambiarNombre(nombre: string): void {
    this._nombre = Producto.validarTexto(nombre, 'El nombre', 120);
  }

  cambiarPrecio(precio: string | number): void {
    this._precioCentimos = aCentimos(precio);
  }

  cambiarStockMinimo(stockMinimo: number): void {
    this._stockMinimo = Producto.validarEnteroNoNegativo(
      stockMinimo,
      'El stock mínimo',
    );
  }

  desactivar(): void {
    this._activo = false;
  }

  activar(): void {
    this._activo = true;
  }

  toJSON() {
    return {
      id: this._id,
      codigo: this._codigo,
      nombre: this._nombre,
      precio: this.precio,
      stock: this._stock,
      stockMinimo: this._stockMinimo,
      activo: this._activo,
      stockBajo: this.tieneStockBajo(),
    };
  }

  private static validarCantidad(cantidad: number): number {
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new ReglaNegocioError(
        'La cantidad debe ser un número entero mayor que cero',
      );
    }
    return cantidad;
  }

  private static validarEnteroNoNegativo(valor: number, campo: string): number {
    if (!Number.isInteger(valor) || valor < 0) {
      throw new ReglaNegocioError(
        `${campo} debe ser un número entero no negativo`,
      );
    }
    return valor;
  }

  private static validarTexto(
    valor: string,
    campo: string,
    maximo: number,
  ): string {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (texto.length === 0) {
      throw new ReglaNegocioError(`${campo} es obligatorio`);
    }
    if (texto.length > maximo) {
      throw new ReglaNegocioError(
        `${campo} no puede superar ${maximo} caracteres`,
      );
    }
    return texto;
  }
}
