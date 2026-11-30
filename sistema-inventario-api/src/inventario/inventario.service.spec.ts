import { NotFoundException } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Producto } from '../productos/producto.js';
import type { ProductosRepository } from '../productos/productos.repository.js';
import type { InventarioRepository } from './inventario.repository.js';
import { InventarioService } from './inventario.service.js';
import type { MovimientoInventario } from './movimiento-inventario.js';

/** Pool falso que solo anota las sentencias de control de la transacción. */
function crearPoolFalso() {
  const sentencias: string[] = [];
  const cliente = {
    query: async (sql: string) => {
      sentencias.push(sql);
      return { rows: [] };
    },
    release: () => {},
  };
  return {
    pool: { connect: async () => cliente } as unknown as Pool,
    sentencias,
  };
}

describe('InventarioService', () => {
  let sentencias: string[];
  let productos: Map<number, Producto>;
  let movimientos: MovimientoInventario[];
  let fallarAlRegistrar: boolean;
  let servicio: InventarioService;
  // Toda operación queda auditada con el usuario que la registra (id_usuario).
  const ID_OPERADOR = 1;
  const registrarEntradaComo = (
    dto: Parameters<InventarioService['registrarEntrada']>[0],
  ) => servicio.registrarEntrada(dto, ID_OPERADOR);

  beforeEach(() => {
    const falso = crearPoolFalso();
    sentencias = falso.sentencias;
    productos = new Map([
      [
        1,
        new Producto({
          id: 1,
          codigo: 'AGUA',
          nombre: 'Agua',
          precio: 2,
          stock: 10,
        }),
      ],
      [
        2,
        new Producto({
          id: 2,
          codigo: 'OLD',
          nombre: 'Viejo',
          precio: 1,
          activo: false,
        }),
      ],
    ]);
    movimientos = [];
    fallarAlRegistrar = false;

    const repoProductos = {
      buscarPorIdParaActualizar: async (id: number) =>
        productos.get(id) ?? null,
      guardarStock: async () => {},
    } as unknown as ProductosRepository;
    const repoInventario = {
      registrar: async (m: MovimientoInventario) => {
        if (fallarAlRegistrar) throw new Error('fallo de base de datos');
        m.confirmarGuardado(movimientos.length + 1, new Date());
        movimientos.push(m);
        return m;
      },
      listar: async () => movimientos,
    } as unknown as InventarioRepository;

    servicio = new InventarioService(falso.pool, repoProductos, repoInventario);
  });

  describe('registrarEntrada', () => {
    it('ejemplo del documento: sube el stock de 7 a 19 con 12 botellas y registra una ENTRADA', async () => {
      productos.get(1)!.descontarStock(3);
      expect(productos.get(1)!.stock).toBe(7);

      const { movimiento, producto } = await registrarEntradaComo({
        productoId: 1,
        cantidad: 12,
      });

      expect(producto.stock).toBe(19);
      expect(movimiento.tipo).toBe('ENTRADA');
      expect(movimiento.cantidad).toBe(12);
      expect(movimiento.id).toBe(1);
      expect(sentencias).toEqual(['BEGIN', 'COMMIT']);
    });

    it('lanza NotFound si el producto no existe y deshace la transacción', async () => {
      await expect(
        registrarEntradaComo({ productoId: 99, cantidad: 1 }),
      ).rejects.toThrow(NotFoundException);
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      expect(movimientos).toHaveLength(0);
    });

    it('rechaza entradas a un producto desactivado', async () => {
      await expect(
        registrarEntradaComo({ productoId: 2, cantidad: 1 }),
      ).rejects.toThrow(/desactivado/);
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      expect(movimientos).toHaveLength(0);
    });

    it.each([0, -5, 1.5])(
      'rechaza la cantidad %s sin registrar nada',
      async (cantidad) => {
        await expect(
          registrarEntradaComo({ productoId: 1, cantidad }),
        ).rejects.toThrow(ReglaNegocioError);
        expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
        expect(movimientos).toHaveLength(0);
      },
    );

    it('si falla el guardado del movimiento, hace ROLLBACK y no confirma', async () => {
      fallarAlRegistrar = true;
      await expect(
        registrarEntradaComo({ productoId: 1, cantidad: 5 }),
      ).rejects.toThrow('fallo de base de datos');
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      expect(sentencias).not.toContain('COMMIT');
      expect(movimientos).toHaveLength(0);
    });
  });

  describe('listarMovimientos', () => {
    it('rechaza un rango de fechas invertido', async () => {
      await expect(
        servicio.listarMovimientos({
          desde: '2026-10-28',
          hasta: '2026-10-01',
        }),
      ).rejects.toThrow(/no puede ser posterior/);
    });

    it('acepta un rango válido', async () => {
      await expect(
        servicio.listarMovimientos({
          desde: '2026-10-01',
          hasta: '2026-10-28',
        }),
      ).resolves.toEqual([]);
    });
  });
});
