/** Forma JSON que devuelve la API para una categoría. */
export interface CategoriaApi {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

/** Datos que se envían al crear o editar una categoría. */
export interface DatosCategoria {
  nombre: string;
  /** `null` elimina la descripción al editar. */
  descripcion?: string | null;
}

/** Agrupación comercial de productos (Bebidas, Abarrotes, Limpieza…). */
export class Categoria {
  constructor(
    readonly id: number,
    readonly nombre: string,
    readonly descripcion: string | null,
    readonly activo: boolean,
  ) {}

  /**
   * Construye el modelo a partir de la respuesta de la API.
   * @param datos Objeto JSON recibido.
   */
  static desdeApi(datos: CategoriaApi): Categoria {
    return new Categoria(datos.id, datos.nombre, datos.descripcion, datos.activo);
  }

  /** Se puede asignar a un producto nuevo o editado. */
  esAsignable(): boolean {
    return this.activo;
  }
}
