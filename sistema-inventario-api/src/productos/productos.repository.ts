import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import type { Consultable } from '../database/transaccion.js';
import { Producto, type FilaProducto } from './producto.js';

/** Producto con el nombre de su categoría (LEFT JOIN: la categoría es opcional). */
const SELECT_PRODUCTOS = `SELECT p.id, p.codigo, p.nombre, p.precio, p.stock, p.stock_minimo, p.estado,
                                 p.id_categoria, c.nombre AS categoria_nombre
                          FROM productos p
                          LEFT JOIN categorias c ON c.id = p.id_categoria`;
const CODIGO_VIOLACION_UNICA = '23505';

/** El código ya lo usa otro producto (violación de `uq_productos_codigo`). */
export class CodigoDuplicadoError extends ReglaNegocioError {
  constructor(codigo: string) {
    super(`Ya existe un producto con el código "${codigo}"`);
    this.name = 'CodigoDuplicadoError';
  }
}

/** Filtros del listado de productos. */
export interface FiltroProductos {
  busqueda?: string;
  incluirInactivos?: boolean;
  idCategoria?: number;
}

/** Capa de persistencia de `productos`: solo SQL parametrizado ($1, $2…), sin reglas de negocio. */
@Injectable()
export class ProductosRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Inserta el producto y le asigna el id generado.
   * @param producto Entidad validada.
   * @param idUsuario Usuario que lo registra (auditoría).
   * @param db Pool o cliente de transacción.
   * @throws {ReglaNegocioError} Si el código ya existe.
   */
  async crear(
    producto: Producto,
    idUsuario: number,
    db: Consultable = this.pool,
  ): Promise<Producto> {
    try {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO productos (codigo, nombre, precio, stock, stock_minimo, estado, id_categoria, id_usuario)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          producto.codigo,
          producto.nombre,
          producto.precio,
          producto.stock,
          producto.stockMinimo,
          producto.activo,
          producto.idCategoria,
          idUsuario,
        ],
      );
      producto.asignarId(rows[0].id);
      return producto;
    } catch (error) {
      if ((error as { code?: string }).code === CODIGO_VIOLACION_UNICA) {
        throw new CodigoDuplicadoError(producto.codigo);
      }
      throw error;
    }
  }

  /** @returns El producto (con su categoría) o `null`. */
  async buscarPorId(
    id: number,
    db: Consultable = this.pool,
  ): Promise<Producto | null> {
    const { rows } = await db.query<FilaProducto>(
      `${SELECT_PRODUCTOS} WHERE p.id = $1`,
      [id],
    );
    return rows[0] ? Producto.desdeFila(rows[0]) : null;
  }

  /**
   * Lee el producto bloqueando su fila hasta el fin de la transacción: dos operaciones
   * simultáneas sobre el mismo producto se ejecutan una detrás de otra. Solo tiene sentido
   * dentro de `enTransaccion`.
   */
  async buscarPorIdParaActualizar(
    id: number,
    db: Consultable,
  ): Promise<Producto | null> {
    const { rows } = await db.query<FilaProducto>(
      `${SELECT_PRODUCTOS} WHERE p.id = $1 FOR UPDATE OF p`,
      [id],
    );
    return rows[0] ? Producto.desdeFila(rows[0]) : null;
  }

  /** Persiste el stock de la entidad; lo usan las operaciones de inventario y ventas. */
  async guardarStock(producto: Producto, db: Consultable): Promise<void> {
    await db.query(`UPDATE productos SET stock = $2 WHERE id = $1`, [
      producto.id,
      producto.stock,
    ]);
  }

  /** @returns El producto con ese código o `null`. */
  async buscarPorCodigo(
    codigo: string,
    db: Consultable = this.pool,
  ): Promise<Producto | null> {
    const { rows } = await db.query<FilaProducto>(
      `${SELECT_PRODUCTOS} WHERE p.codigo = $1`,
      [codigo],
    );
    return rows[0] ? Producto.desdeFila(rows[0]) : null;
  }

  /**
   * @param filtro Búsqueda por texto, inactivos y categoría.
   * @returns Productos ordenados por nombre.
   */
  async listar(
    filtro: FiltroProductos = {},
    db: Consultable = this.pool,
  ): Promise<Producto[]> {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    if (!filtro.incluirInactivos) {
      condiciones.push('p.estado = true');
    }
    if (filtro.busqueda?.trim()) {
      valores.push(`%${filtro.busqueda.trim()}%`);
      condiciones.push(
        `(p.codigo ILIKE $${valores.length} OR p.nombre ILIKE $${valores.length})`,
      );
    }
    if (filtro.idCategoria !== undefined) {
      valores.push(filtro.idCategoria);
      condiciones.push(`p.id_categoria = $${valores.length}`);
    }
    const where = condiciones.length
      ? `WHERE ${condiciones.join(' AND ')}`
      : '';
    const { rows } = await db.query<FilaProducto>(
      `${SELECT_PRODUCTOS} ${where} ORDER BY p.nombre, p.id`,
      valores,
    );
    return rows.map((fila) => Producto.desdeFila(fila));
  }

  /** Productos activos con stock <= stock_minimo. */
  async listarStockBajo(db: Consultable = this.pool): Promise<Producto[]> {
    const { rows } = await db.query<FilaProducto>(
      `${SELECT_PRODUCTOS}
       WHERE p.estado = true AND p.stock <= p.stock_minimo
       ORDER BY p.stock, p.nombre, p.id`,
    );
    return rows.map((fila) => Producto.desdeFila(fila));
  }

  /** Guarda los datos editables del catálogo. El stock solo cambia con movimientos de inventario. */
  async actualizar(
    producto: Producto,
    db: Consultable = this.pool,
  ): Promise<void> {
    await db.query(
      `UPDATE productos SET nombre = $2, precio = $3, stock_minimo = $4, estado = $5, id_categoria = $6
       WHERE id = $1`,
      [
        producto.id,
        producto.nombre,
        producto.precio,
        producto.stockMinimo,
        producto.activo,
        producto.idCategoria,
      ],
    );
  }

  /**
   * Siguiente correlativo libre para los códigos internos de un prefijo
   * (`BEB-001`, `BEB-002`…): el mayor número usado + 1.
   * @param prefijo Prefijo de 3 letras, en mayúsculas.
   * @returns El número a usar (1 si no hay ninguno).
   */
  async siguienteNumeroInterno(
    prefijo: string,
    db: Consultable = this.pool,
  ): Promise<number> {
    const { rows } = await db.query<{ siguiente: number }>(
      `SELECT COALESCE(MAX(substring(codigo FROM '-([0-9]+)$')::int), 0) + 1 AS siguiente
       FROM productos
       WHERE codigo ~ ('^' || $1 || '-[0-9]+$')`,
      [prefijo],
    );
    return rows[0].siguiente;
  }
}
