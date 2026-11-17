import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { PG_POOL } from '../database/database.module.js';
import { agregarFiltroPorDia } from '../database/filtro-por-dia.js';
import type { Consultable } from '../database/transaccion.js';
import {
  MovimientoInventario,
  type FilaMovimiento,
  type TipoMovimiento,
} from './movimiento-inventario.js';

/** Filtros del historial de movimientos. */
export interface FiltroMovimientos {
  productoId?: number;
  tipo?: TipoMovimiento;
  /** Fecha local del negocio, formato AAAA-MM-DD, inclusive. */
  desde?: string;
  /** Fecha local del negocio, formato AAAA-MM-DD, inclusive. */
  hasta?: string;
  limite?: number;
}

export const LIMITE_MOVIMIENTOS_POR_DEFECTO = 100;

/** Capa de persistencia de `movimientos_inventario`. */
@Injectable()
export class InventarioRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Inserta el movimiento y confirma su id y fecha.
   * @param movimiento Movimiento validado.
   * @param idUsuario Usuario que lo registra (auditoría).
   * @param db Debe ser el cliente de la transacción de la venta o entrada.
   */
  async registrar(
    movimiento: MovimientoInventario,
    idUsuario: number,
    db: Consultable = this.pool,
  ): Promise<MovimientoInventario> {
    const { rows } = await db.query<{ id: number; fecha: Date }>(
      `INSERT INTO movimientos_inventario (id_producto, tipo, cantidad, id_venta, id_usuario)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, fecha`,
      [
        movimiento.productoId,
        movimiento.tipo,
        movimiento.cantidad,
        movimiento.ventaId,
        idUsuario,
      ],
    );
    movimiento.confirmarGuardado(rows[0].id, rows[0].fecha);
    return movimiento;
  }

  /** Historial de movimientos, del más reciente al más antiguo. */
  async listar(
    filtro: FiltroMovimientos = {},
    db: Consultable = this.pool,
  ): Promise<MovimientoInventario[]> {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    const parametro = (valor: unknown) => `$${valores.push(valor)}`;

    if (filtro.productoId !== undefined) {
      condiciones.push(`m.id_producto = ${parametro(filtro.productoId)}`);
    }
    if (filtro.tipo) {
      condiciones.push(`m.tipo = ${parametro(filtro.tipo)}`);
    }
    agregarFiltroPorDia('m.fecha', filtro, condiciones, parametro);
    const where = condiciones.length
      ? `WHERE ${condiciones.join(' AND ')}`
      : '';
    const limite = parametro(filtro.limite ?? LIMITE_MOVIMIENTOS_POR_DEFECTO);

    const { rows } = await db.query<FilaMovimiento>(
      `SELECT m.id, m.id_producto, m.tipo, m.cantidad, m.fecha, m.id_venta,
              p.codigo AS producto_codigo, p.nombre AS producto_nombre
       FROM movimientos_inventario m
       JOIN productos p ON p.id = m.id_producto
       ${where}
       ORDER BY m.fecha DESC, m.id DESC
       LIMIT ${limite}`,
      valores,
    );
    return rows.map((fila) => MovimientoInventario.desdeFila(fila));
  }
}
