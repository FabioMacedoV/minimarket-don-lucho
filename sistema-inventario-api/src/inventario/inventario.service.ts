import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Pool } from 'pg';
import { validarRangoFechas } from '../common/rango-fechas.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import { enTransaccion } from '../database/transaccion.js';
import type { Producto } from '../productos/producto.js';
import { ProductosRepository } from '../productos/productos.repository.js';
import { CrearEntradaDto } from './dto/crear-entrada.dto.js';
import {
  InventarioRepository,
  type FiltroMovimientos,
} from './inventario.repository.js';
import { MovimientoInventario } from './movimiento-inventario.js';

/** Resultado de registrar una entrada: el movimiento y el producto con su stock nuevo. */
export interface ResultadoEntrada {
  movimiento: MovimientoInventario;
  producto: Producto;
}

/** Reglas de negocio del inventario: entradas de mercadería e historial. */
@Injectable()
export class InventarioService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly productos: ProductosRepository,
    private readonly repositorio: InventarioRepository,
  ) {}

  /**
   * Suma stock y registra el movimiento ENTRADA en una sola transacción.
   * La carga inicial de un producto también se registra así (entrada de apertura).
   */
  registrarEntrada(
    dto: CrearEntradaDto,
    idUsuario: number,
  ): Promise<ResultadoEntrada> {
    return enTransaccion(this.pool, async (cliente) => {
      // La fila queda bloqueada: dos entradas simultáneas del mismo producto no se pisan.
      const producto = await this.productos.buscarPorIdParaActualizar(
        dto.productoId,
        cliente,
      );
      if (!producto) {
        throw new NotFoundException(
          `No existe el producto con id ${dto.productoId}`,
        );
      }
      if (!producto.activo) {
        throw new ReglaNegocioError(
          `El producto "${producto.nombre}" está desactivado; actívalo para registrar entradas`,
        );
      }

      const movimiento = MovimientoInventario.entrada(
        producto.id!,
        dto.cantidad,
      );
      producto.aumentarStock(movimiento.cantidad);

      await this.productos.guardarStock(producto, cliente);
      await this.repositorio.registrar(movimiento, idUsuario, cliente);
      return { movimiento, producto };
    });
  }

  /**
   * @param filtro Producto, tipo y rango de fechas (días de Lima).
   * @throws {ReglaNegocioError} Si el rango de fechas es incoherente.
   */
  async listarMovimientos(
    filtro: FiltroMovimientos = {},
  ): Promise<MovimientoInventario[]> {
    validarRangoFechas(filtro);
    return this.repositorio.listar(filtro);
  }
}
