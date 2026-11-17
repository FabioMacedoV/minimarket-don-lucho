import { ReglaNegocioError } from '../common/regla-negocio.error.js';

/** Longitudes máximas, iguales a las columnas de la tabla `categorias`. */
export const NOMBRE_CATEGORIA_MAXIMO = 60;
export const DESCRIPCION_CATEGORIA_MAXIMO = 200;

/** Datos para construir una categoría (desde un DTO o desde la base de datos). */
export interface DatosCategoria {
  id?: number;
  nombre: string;
  descripcion?: string | null;
  activo?: boolean;
}

/** Fila tal como la devuelve `pg` para la tabla `categorias`. */
export interface FilaCategoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  estado: boolean;
}

/**
 * Agrupación comercial de productos (Bebidas, Abarrotes, Limpieza…).
 * Encapsula sus reglas: nombre obligatorio y acotado, descripción opcional, y se
 * desactiva en lugar de borrarse para no romper el historial de los productos.
 */
export class Categoria {
  private _id?: number;
  private _nombre: string;
  private _descripcion: string | null;
  private _activo: boolean;

  /**
   * @param datos Valores iniciales de la categoría.
   * @throws {ReglaNegocioError} Si el nombre está vacío o algún texto excede su máximo.
   */
  constructor(datos: DatosCategoria) {
    this._id = datos.id;
    this._nombre = Categoria.validarNombre(datos.nombre);
    this._descripcion = Categoria.validarDescripcion(datos.descripcion);
    this._activo = datos.activo ?? true;
  }

  /**
   * Reconstruye la entidad a partir de una fila de la base de datos.
   * @param fila Fila de `categorias`.
   * @returns La categoría equivalente.
   */
  static desdeFila(fila: FilaCategoria): Categoria {
    return new Categoria({
      id: fila.id,
      nombre: fila.nombre,
      descripcion: fila.descripcion,
      activo: fila.estado,
    });
  }

  get id(): number | undefined {
    return this._id;
  }

  get nombre(): string {
    return this._nombre;
  }

  get descripcion(): string | null {
    return this._descripcion;
  }

  get activo(): boolean {
    return this._activo;
  }

  /**
   * Asigna el id generado por la base de datos; solo se permite una vez.
   * @param id Identificador asignado por PostgreSQL.
   * @throws {ReglaNegocioError} Si la categoría ya tenía id.
   */
  asignarId(id: number): void {
    if (this._id !== undefined) {
      throw new ReglaNegocioError(
        'La categoría ya tiene un identificador asignado',
      );
    }
    this._id = id;
  }

  /**
   * @param nombre Nuevo nombre visible de la categoría.
   * @throws {ReglaNegocioError} Si el nombre no es válido.
   */
  cambiarNombre(nombre: string): void {
    this._nombre = Categoria.validarNombre(nombre);
  }

  /**
   * @param descripcion Texto descriptivo; `null` o vacío la elimina.
   * @throws {ReglaNegocioError} Si supera el máximo permitido.
   */
  cambiarDescripcion(descripcion: string | null): void {
    this._descripcion = Categoria.validarDescripcion(descripcion);
  }

  /** Deja de ofrecerse para nuevos productos; los existentes la conservan. */
  desactivar(): void {
    this._activo = false;
  }

  /** Vuelve a estar disponible para clasificar productos. */
  activar(): void {
    this._activo = true;
  }

  /** @returns La forma pública de la categoría en la API. */
  toJSON() {
    return {
      id: this._id,
      nombre: this._nombre,
      descripcion: this._descripcion,
      activo: this._activo,
    };
  }

  private static validarNombre(nombre: string): string {
    const texto = typeof nombre === 'string' ? nombre.trim() : '';
    if (texto.length === 0) {
      throw new ReglaNegocioError('El nombre de la categoría es obligatorio');
    }
    if (texto.length > NOMBRE_CATEGORIA_MAXIMO) {
      throw new ReglaNegocioError(
        `El nombre de la categoría no puede superar ${NOMBRE_CATEGORIA_MAXIMO} caracteres`,
      );
    }
    return texto;
  }

  private static validarDescripcion(
    descripcion: string | null | undefined,
  ): string | null {
    const texto = typeof descripcion === 'string' ? descripcion.trim() : '';
    if (texto.length > DESCRIPCION_CATEGORIA_MAXIMO) {
      throw new ReglaNegocioError(
        `La descripción no puede superar ${DESCRIPCION_CATEGORIA_MAXIMO} caracteres`,
      );
    }
    return texto.length > 0 ? texto : null;
  }
}
