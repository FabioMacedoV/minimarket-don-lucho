import {
  digitoVerificadorValido,
  esCodigoDeBarras,
} from '../common/codigo-barras.js';
import { aCentimos, deCentimos } from '../common/dinero.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';

/** Datos para construir un producto (desde un DTO o desde la base de datos). */
export interface DatosProducto {
  id?: number;
  codigo: string;
  nombre: string;
  precio: string | number;
  stock?: number;
  stockMinimo?: number;
  activo?: boolean;
  idCategoria?: number | null;
  /** Nombre de la categoría, presente cuando se lee con un JOIN. */
  categoriaNombre?: string | null;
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
  id_categoria?: number | null;
  categoria_nombre?: string | null;
}

/**
 * Artículo del catálogo con su stock. Encapsula sus reglas: textos acotados, precio en
 * céntimos enteros (sin floats), stock que nunca queda negativo y alerta de reposición.
 */
export class Producto {
  private _id?: number;
  private readonly _codigo: string;
  private _nombre: string;
  // El dinero se guarda en céntimos enteros para no usar floats.
  private _precioCentimos: number;
  private _stock: number;
  private _stockMinimo: number;
  private _activo: boolean;
  private _idCategoria: number | null;
  private _categoriaNombre: string | null;

  /**
   * @param datos Valores iniciales.
   * @throws {ReglaNegocioError} Si algún dato no cumple las reglas.
   */
  constructor(datos: DatosProducto) {
    this._id = datos.id;
    this._codigo = Producto.validarCodigo(datos.codigo);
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
    this._idCategoria = Producto.validarIdCategoria(datos.idCategoria ?? null);
    this._categoriaNombre = datos.categoriaNombre ?? null;
  }

  /** Reconstruye el producto desde una fila de `productos` (con su categoría si vino en el JOIN). */
  static desdeFila(fila: FilaProducto): Producto {
    return new Producto({
      id: fila.id,
      codigo: fila.codigo,
      nombre: fila.nombre,
      precio: fila.precio,
      stock: fila.stock,
      stockMinimo: fila.stock_minimo,
      activo: fila.estado,
      idCategoria: fila.id_categoria ?? null,
      categoriaNombre: fila.categoria_nombre ?? null,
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

  get idCategoria(): number | null {
    return this._idCategoria;
  }

  get categoriaNombre(): string | null {
    return this._categoriaNombre;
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

  /**
   * @param cantidad Unidades pedidas (entero > 0).
   * @returns `true` si alcanzan.
   * @throws {ReglaNegocioError} Si la cantidad no es válida.
   */
  hayStockPara(cantidad: number): boolean {
    return Producto.validarCantidad(cantidad) <= this._stock;
  }

  /**
   * Suma unidades (entrada de mercadería).
   * @throws {ReglaNegocioError} Si la cantidad no es un entero > 0.
   */
  aumentarStock(cantidad: number): void {
    this._stock += Producto.validarCantidad(cantidad);
  }

  /**
   * Resta unidades (venta).
   * @throws {ReglaNegocioError} Si la cantidad no es válida o no hay stock suficiente.
   */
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

  /** @throws {ReglaNegocioError} Si el nombre está vacío o supera 120 caracteres. */
  cambiarNombre(nombre: string): void {
    this._nombre = Producto.validarTexto(nombre, 'El nombre', 120);
  }

  /**
   * @param precio Monto con hasta 2 decimales.
   * @throws {ReglaNegocioError} Si es negativo o tiene más decimales.
   */
  cambiarPrecio(precio: string | number): void {
    this._precioCentimos = aCentimos(precio);
  }

  /** @throws {ReglaNegocioError} Si no es un entero no negativo. */
  cambiarStockMinimo(stockMinimo: number): void {
    this._stockMinimo = Producto.validarEnteroNoNegativo(
      stockMinimo,
      'El stock mínimo',
    );
  }

  /**
   * Clasifica el producto en una categoría, o lo deja sin categoría con `null`.
   * El servicio comprueba antes que la categoría exista y esté activa.
   * @param idCategoria Id de la categoría o `null`.
   * @param nombre Nombre de la categoría, para la respuesta de la API.
   */
  cambiarCategoria(
    idCategoria: number | null,
    nombre: string | null = null,
  ): void {
    this._idCategoria = Producto.validarIdCategoria(idCategoria);
    this._categoriaNombre = idCategoria === null ? null : nombre;
  }

  /** Deja de venderse; se conserva para el historial (no se borra). */
  desactivar(): void {
    this._activo = false;
  }

  activar(): void {
    this._activo = true;
  }

  /** @returns La forma pública del producto en la API (precio como texto `"2.00"`). */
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
      idCategoria: this._idCategoria,
      categoria: this._categoriaNombre,
    };
  }

  /**
   * El código es el de barras del empaque (EAN/UPC) o uno interno (`BEB-007`).
   * Si tiene forma de código de barras, se exige un dígito verificador correcto:
   * así se detecta un número incompleto o mal tecleado antes de guardarlo.
   */
  private static validarCodigo(codigo: string): string {
    const texto = Producto.validarTexto(codigo, 'El código', 30);
    if (!/^[A-Za-z0-9._-]+$/.test(texto)) {
      throw new ReglaNegocioError(
        'El código solo admite letras, números, punto, guion y guion bajo',
      );
    }
    if (esCodigoDeBarras(texto) && !digitoVerificadorValido(texto)) {
      throw new ReglaNegocioError(
        `El código de barras "${texto}" no es válido: revisa que esté completo y bien escrito`,
      );
    }
    return texto.toUpperCase();
  }

  private static validarIdCategoria(id: number | null): number | null {
    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      throw new ReglaNegocioError('La categoría indicada no es válida');
    }
    return id;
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
