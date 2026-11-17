import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Pool } from 'pg';
import { validarRangoFechas } from '../common/rango-fechas.js';
import { PG_POOL } from '../database/database.module.js';
import { enTransaccion } from '../database/transaccion.js';
import { InventarioRepository } from '../inventario/inventario.repository.js';
import type { Producto } from '../productos/producto.js';
import { ProductosRepository } from '../productos/productos.repository.js';
import { CrearVentaDto } from './dto/crear-venta.dto.js';
import { Venta } from './venta.js';
import {
  VentasRepository,
  type FiltroVentas,
  type ResumenVentas,
} from './ventas.repository.js';

/** Respuesta del listado: ventas más el resumen del filtro. */
export interface ListadoVentas extends ResumenVentas {
  ventas: Venta[];
}

/** Reglas de negocio de las ventas. */
@Injectable()
export class VentasService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly productos: ProductosRepository,
    private readonly inventario: InventarioRepository,
    private readonly repositorio: VentasRepository,
  ) {}

  /**
   * Registra una venta completa en una sola transacción: venta + detalles + descuento de
   * stock + movimientos SALIDA. Si cualquier paso falla, no queda nada guardado.
   */
  registrar(dto: CrearVentaDto, idUsuario: number): Promise<Venta> {
    const cantidades = this.consolidar(dto);

    return enTransaccion(this.pool, async (cliente) => {
      // 1. Bloquear y leer los productos en orden de id: dos ventas simultáneas que
      //    comparten productos se esperan entre sí en lugar de bloquearse mutuamente,
      //    y la que llegue segunda ve el stock ya descontado por la primera.
      const idsOrdenados = [...cantidades.keys()].sort((a, b) => a - b);
      const productos = new Map<number, Producto>();
      for (const id of idsOrdenados) {
        const producto = await this.productos.buscarPorIdParaActualizar(
          id,
          cliente,
        );
        if (!producto) {
          throw new NotFoundException(`No existe el producto con id ${id}`);
        }
        productos.set(id, producto);
      }

      // 2. La venta valida y descuenta (en memoria), en el orden en que se pidió.
      const venta = new Venta();
      for (const [id, cantidad] of cantidades) {
        venta.agregarProducto(productos.get(id)!, cantidad);
      }
      venta.validarCompleta();

      // 3. Persistir todo; recién aquí se toca la base de datos con datos ya validados.
      await this.repositorio.crear(venta, idUsuario, cliente);
      for (const producto of productos.values()) {
        await this.productos.guardarStock(producto, cliente);
      }
      for (const movimiento of venta.movimientosDeSalida()) {
        await this.inventario.registrar(movimiento, idUsuario, cliente);
      }
      return venta;
    });
  }

  /** @throws {NotFoundException} Si la venta no existe. */
  async obtener(id: number): Promise<Venta> {
    const venta = await this.repositorio.buscarPorId(id);
    if (!venta) {
      throw new NotFoundException(`No existe la venta con id ${id}`);
    }
    return venta;
  }

  /** @throws {ReglaNegocioError} Si el rango de fechas es incoherente. */
  async listar(filtro: FiltroVentas = {}): Promise<ListadoVentas> {
    validarRangoFechas(filtro);
    const [ventas, resumen] = await Promise.all([
      this.repositorio.listar(filtro),
      this.repositorio.resumir(filtro),
    ]);
    return { ventas, ...resumen };
  }

  /** Si un producto se repite en el pedido, suma sus cantidades en una sola línea. */
  private consolidar(dto: CrearVentaDto): Map<number, number> {
    const cantidades = new Map<number, number>();
    for (const item of dto.items) {
      cantidades.set(
        item.productoId,
        (cantidades.get(item.productoId) ?? 0) + item.cantidad,
      );
    }
    return cantidades;
  }
}
