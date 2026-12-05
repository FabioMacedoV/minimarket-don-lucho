import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ZONA_HORARIA } from '../common/zona-horaria.js';
import { PG_POOL } from '../database/database.module.js';
import type { Consultable } from '../database/transaccion.js';

/** Ventas de un día local del negocio. */
export interface FilaVentasDia {
  dia: string;
  cantidad: number;
  total: string;
}

/** Producto con lo vendido en el período. */
export interface FilaProductoVendido {
  id: number;
  codigo: string;
  nombre: string;
  unidades: number;
  total: string;
}

/** Lo vendido en el período por categoría («Sin categoría» incluida). */
export interface FilaVentasCategoria {
  categoria: string;
  unidades: number;
  total: string;
}

/** Ventas por hora del día (0–23, hora de Lima). */
export interface FilaVentasHora {
  hora: number;
  cantidad: number;
}

/**
 * Consultas de solo lectura para los indicadores del inicio. Toda la agregación la hace
 * PostgreSQL (no se trae venta por venta) y los días se cuentan en la zona del negocio.
 * $1 = días del período (incluido hoy), $2 = zona horaria.
 */
@Injectable()
export class ReportesRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Total y cantidad de ventas de cada día del período, incluidos los días sin ventas.
   * @param dias Días hacia atrás desde hoy, incluido hoy.
   * @returns Un registro por día, del más antiguo al más reciente.
   */
  async ventasPorDia(
    dias: number,
    db: Consultable = this.pool,
  ): Promise<FilaVentasDia[]> {
    const { rows } = await db.query<FilaVentasDia>(
      `WITH hoy AS (SELECT (now() AT TIME ZONE $2)::date AS d),
            dias AS (
              SELECT generate_series(hoy.d - ($1::int - 1), hoy.d, interval '1 day')::date AS dia
              FROM hoy
            )
       SELECT to_char(dias.dia, 'YYYY-MM-DD') AS dia,
              count(v.id)::int AS cantidad,
              COALESCE(sum(v.total), 0)::numeric(14,2)::text AS total
       FROM dias
       LEFT JOIN ventas v ON (v.fecha AT TIME ZONE $2)::date = dias.dia
       GROUP BY dias.dia
       ORDER BY dias.dia`,
      [dias, ZONA_HORARIA],
    );
    return rows;
  }

  /**
   * @param dias Días del período, incluido hoy.
   * @param limite Cuántos productos devolver.
   * @returns Los productos con más unidades vendidas en el período.
   */
  async productosMasVendidos(
    dias: number,
    limite = 5,
    db: Consultable = this.pool,
  ): Promise<FilaProductoVendido[]> {
    const { rows } = await db.query<FilaProductoVendido>(
      `SELECT p.id, p.codigo, p.nombre,
              sum(d.cantidad)::int AS unidades,
              sum(d.cantidad * d.precio_vendido)::numeric(14,2)::text AS total
       FROM detalles_ventas d
       JOIN ventas v ON v.id = d.id_venta
       JOIN productos p ON p.id = d.id_producto
       WHERE (v.fecha AT TIME ZONE $2)::date > (now() AT TIME ZONE $2)::date - $1::int
       GROUP BY p.id, p.codigo, p.nombre
       ORDER BY unidades DESC, sum(d.cantidad * d.precio_vendido) DESC, p.nombre
       LIMIT $3`,
      [dias, ZONA_HORARIA, limite],
    );
    return rows;
  }

  /**
   * @param dias Días del período, incluido hoy.
   * @returns Lo vendido por categoría, de mayor a menor importe.
   */
  async ventasPorCategoria(
    dias: number,
    db: Consultable = this.pool,
  ): Promise<FilaVentasCategoria[]> {
    const { rows } = await db.query<FilaVentasCategoria>(
      `SELECT COALESCE(c.nombre, 'Sin categoría') AS categoria,
              sum(d.cantidad)::int AS unidades,
              sum(d.cantidad * d.precio_vendido)::numeric(14,2)::text AS total
       FROM detalles_ventas d
       JOIN ventas v ON v.id = d.id_venta
       JOIN productos p ON p.id = d.id_producto
       LEFT JOIN categorias c ON c.id = p.id_categoria
       WHERE (v.fecha AT TIME ZONE $2)::date > (now() AT TIME ZONE $2)::date - $1::int
       GROUP BY COALESCE(c.nombre, 'Sin categoría')
       ORDER BY sum(d.cantidad * d.precio_vendido) DESC, categoria`,
      [dias, ZONA_HORARIA],
    );
    return rows;
  }

  /**
   * @param dias Días del período, incluido hoy.
   * @returns Cantidad de ventas por hora del día (solo las horas con ventas).
   */
  async ventasPorHora(
    dias: number,
    db: Consultable = this.pool,
  ): Promise<FilaVentasHora[]> {
    const { rows } = await db.query<FilaVentasHora>(
      `SELECT extract(hour FROM v.fecha AT TIME ZONE $2)::int AS hora,
              count(*)::int AS cantidad
       FROM ventas v
       WHERE (v.fecha AT TIME ZONE $2)::date > (now() AT TIME ZONE $2)::date - $1::int
       GROUP BY 1
       ORDER BY 1`,
      [dias, ZONA_HORARIA],
    );
    return rows;
  }
}
