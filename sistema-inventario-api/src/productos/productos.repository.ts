import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import type { Consultable } from '../database/transaccion.js';
import { Producto, type FilaProducto } from './producto.js';

const COLUMNAS = 'id, codigo, nombre, precio, stock, stock_minimo, estado';
const CODIGO_VIOLACION_UNICA = '23505';

export interface FiltroProductos {
  busqueda?: string;
  incluirInactivos?: boolean;
}

@Injectable()
export class ProductosRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async crear(
    producto: Producto,
    idUsuario: number,
    db: Consultable = this.pool,
  ): Promise<Producto> {
    try {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO productos (codigo, nombre, precio, stock, stock_minimo, estado, id_usuario)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          producto.codigo,
          producto.nombre,
          producto.precio,
          producto.stock,
          producto.stockMinimo,
          producto.activo,
          idUsuario,
        ],
      );
      producto.asignarId(rows[0].id);
      return producto;
    } catch (error) {
      if ((error as { code?: string }).code === CODIGO_VIOLACION_UNICA) {
        throw new ReglaNegocioError(
          `Ya existe un producto con el código "${producto.codigo}"`,
        );
      }
      throw error;
    }
  }

  async buscarPorId(
    id: number,
    db: Consultable = this.pool,
  ): Promise<Producto | null> {
    const { rows } = await db.query<FilaProducto>(
      `SELECT ${COLUMNAS} FROM productos WHERE id = $1`,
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
      `SELECT ${COLUMNAS} FROM productos WHERE id = $1 FOR UPDATE`,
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

  async buscarPorCodigo(
    codigo: string,
    db: Consultable = this.pool,
  ): Promise<Producto | null> {
    const { rows } = await db.query<FilaProducto>(
      `SELECT ${COLUMNAS} FROM productos WHERE codigo = $1`,
      [codigo],
    );
    return rows[0] ? Producto.desdeFila(rows[0]) : null;
  }

  async listar(
    filtro: FiltroProductos = {},
    db: Consultable = this.pool,
  ): Promise<Producto[]> {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    if (!filtro.incluirInactivos) {
      condiciones.push('estado = true');
    }
    if (filtro.busqueda?.trim()) {
      valores.push(`%${filtro.busqueda.trim()}%`);
      condiciones.push(
        `(codigo ILIKE $${valores.length} OR nombre ILIKE $${valores.length})`,
      );
    }
    const where = condiciones.length
      ? `WHERE ${condiciones.join(' AND ')}`
      : '';
    const { rows } = await db.query<FilaProducto>(
      `SELECT ${COLUMNAS} FROM productos ${where} ORDER BY nombre, id`,
      valores,
    );
    return rows.map((fila) => Producto.desdeFila(fila));
  }

  /** Productos activos con stock <= stock_minimo. */
  async listarStockBajo(db: Consultable = this.pool): Promise<Producto[]> {
    const { rows } = await db.query<FilaProducto>(
      `SELECT ${COLUMNAS} FROM productos
       WHERE estado = true AND stock <= stock_minimo
       ORDER BY stock, nombre, id`,
    );
    return rows.map((fila) => Producto.desdeFila(fila));
  }

  /** Guarda los datos editables del catálogo. El stock solo cambia con movimientos de inventario. */
  async actualizar(
    producto: Producto,
    db: Consultable = this.pool,
  ): Promise<void> {
    await db.query(
      `UPDATE productos SET nombre = $2, precio = $3, stock_minimo = $4, estado = $5 WHERE id = $1`,
      [
        producto.id,
        producto.nombre,
        producto.precio,
        producto.stockMinimo,
        producto.activo,
      ],
    );
  }
}
