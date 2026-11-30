import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { PG_POOL } from '../database/database.module.js';
import { agregarFiltroPorDia } from '../database/filtro-por-dia.js';
import type { Consultable } from '../database/transaccion.js';
import type { FilaDetalleVenta } from './detalle-venta.js';
import { Venta, type FilaVenta } from './venta.js';

/** Filtros del listado de ventas. */
export interface FiltroVentas {
  /** Fecha local del negocio, formato AAAA-MM-DD, inclusive. */
  desde?: string;
  /** Fecha local del negocio, formato AAAA-MM-DD, inclusive. */
  hasta?: string;
  limite?: number;
}

/** Totales del filtro completo (sin aplicar el límite de filas). */
export interface ResumenVentas {
  cantidadVentas: number;
  /** Suma de los totales de todas las ventas del filtro (sin aplicar el límite). */
  totalVendido: string;
}

export const LIMITE_VENTAS_POR_DEFECTO = 100;

const SELECT_DETALLES = `SELECT d.id, d.id_venta, d.id_producto, d.cantidad, d.precio_vendido,
                                p.codigo AS producto_codigo, p.nombre AS producto_nombre
                         FROM detalles_ventas d
                         JOIN productos p ON p.id = d.id_producto`;

/** Capa de persistencia de `ventas` y `detalles_ventas`. */
@Injectable()
export class VentasRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /** Inserta la venta y todos sus detalles. Debe llamarse dentro de una transacción. */
  async crear(
    venta: Venta,
    idUsuario: number,
    db: Consultable = this.pool,
  ): Promise<Venta> {
    const { rows } = await db.query<{ id: number; fecha: Date }>(
      `INSERT INTO ventas (total, id_usuario) VALUES ($1, $2) RETURNING id, fecha`,
      [venta.total, idUsuario],
    );
    venta.confirmarGuardado(rows[0].id, rows[0].fecha);

    const detalles = venta.detalles;
    await db.query(
      `INSERT INTO detalles_ventas (id_venta, id_producto, cantidad, precio_vendido)
       SELECT $1, id_producto, cantidad, precio_vendido
       FROM unnest($2::int[], $3::int[], $4::numeric[]) AS t(id_producto, cantidad, precio_vendido)`,
      [
        venta.id,
        detalles.map((d) => d.productoId),
        detalles.map((d) => d.cantidad),
        detalles.map((d) => d.precioVendido),
      ],
    );
    return venta;
  }

  /** @returns La venta con sus detalles o `null`. */
  async buscarPorId(
    id: number,
    db: Consultable = this.pool,
  ): Promise<Venta | null> {
    const { rows } = await db.query<FilaVenta>(
      `SELECT id, fecha, total FROM ventas WHERE id = $1`,
      [id],
    );
    if (!rows[0]) return null;
    const detalles = await db.query<FilaDetalleVenta>(
      `${SELECT_DETALLES} WHERE d.id_venta = $1 ORDER BY d.id`,
      [id],
    );
    return Venta.desdeFilas(rows[0], detalles.rows);
  }

  /** Ventas con sus detalles, de la más reciente a la más antigua. */
  async listar(
    filtro: FiltroVentas = {},
    db: Consultable = this.pool,
  ): Promise<Venta[]> {
    const { condiciones, valores, parametro } = this.condiciones(filtro);
    const where = condiciones.length
      ? `WHERE ${condiciones.join(' AND ')}`
      : '';
    const limite = parametro(filtro.limite ?? LIMITE_VENTAS_POR_DEFECTO);

    const { rows: filasVenta } = await db.query<FilaVenta>(
      `SELECT v.id, v.fecha, v.total FROM ventas v ${where}
       ORDER BY v.fecha DESC, v.id DESC LIMIT ${limite}`,
      valores,
    );
    if (filasVenta.length === 0) return [];

    const { rows: filasDetalle } = await db.query<FilaDetalleVenta>(
      `${SELECT_DETALLES} WHERE d.id_venta = ANY($1::int[]) ORDER BY d.id_venta, d.id`,
      [filasVenta.map((v) => v.id)],
    );
    return filasVenta.map((fila) =>
      Venta.desdeFilas(
        fila,
        filasDetalle.filter((d) => d.id_venta === fila.id),
      ),
    );
  }

  /** @returns Cantidad de ventas y total vendido del filtro. */
  async resumir(
    filtro: FiltroVentas = {},
    db: Consultable = this.pool,
  ): Promise<ResumenVentas> {
    const { condiciones, valores } = this.condiciones(filtro);
    const where = condiciones.length
      ? `WHERE ${condiciones.join(' AND ')}`
      : '';
    const { rows } = await db.query<{ cantidad: number; total: string }>(
      `SELECT count(*)::int AS cantidad, COALESCE(sum(v.total), 0)::numeric(14,2)::text AS total
       FROM ventas v ${where}`,
      valores,
    );
    return { cantidadVentas: rows[0].cantidad, totalVendido: rows[0].total };
  }

  private condiciones(filtro: FiltroVentas) {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    const parametro = (valor: unknown) => `$${valores.push(valor)}`;
    agregarFiltroPorDia('v.fecha', filtro, condiciones, parametro);
    return { condiciones, valores, parametro };
  }
}
