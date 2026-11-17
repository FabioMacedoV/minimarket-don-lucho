import { NotFoundException } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import type { InventarioRepository } from '../inventario/inventario.repository.js';
import type { MovimientoInventario } from '../inventario/movimiento-inventario.js';
import { Producto } from '../productos/producto.js';
import type { ProductosRepository } from '../productos/productos.repository.js';
import type { Venta } from './venta.js';
import type { VentasRepository } from './ventas.repository.js';
import { VentasService } from './ventas.service.js';

describe('VentasService', () => {
  let sentencias: string[];
  let productos: Map<number, Producto>;
  let ordenDeBloqueo: number[];
  let stockGuardado: Map<number, number>;
  let movimientos: MovimientoInventario[];
  let ventasGuardadas: Venta[];
  let fallarAlRegistrarMovimiento: boolean;
  let servicio: VentasService;
  // Toda operación queda auditada con el usuario que la registra (id_usuario).
  const ID_OPERADOR = 1;
  const registrarComo = (dto: Parameters<VentasService['registrar']>[0]) =>
    servicio.registrar(dto, ID_OPERADOR);

  beforeEach(() => {
    sentencias = [];
    const cliente = {
      query: async (sql: string) => {
        sentencias.push(sql);
        return { rows: [] };
      },
      release: () => {},
    };
    const pool = { connect: async () => cliente } as unknown as Pool;

    productos = new Map([
      [
        1,
        new Producto({
          id: 1,
          codigo: 'AGUA',
          nombre: 'Agua',
          precio: '2.00',
          stock: 10,
        }),
      ],
      [
        2,
        new Producto({
          id: 2,
          codigo: 'ARR',
          nombre: 'Arroz',
          precio: '4.50',
          stock: 5,
        }),
      ],
      [
        3,
        new Producto({
          id: 3,
          codigo: 'CAFE',
          nombre: 'Café',
          precio: '9.90',
          stock: 1,
        }),
      ],
      [
        4,
        new Producto({
          id: 4,
          codigo: 'OLD',
          nombre: 'Viejo',
          precio: 1,
          stock: 9,
          activo: false,
        }),
      ],
    ]);
    ordenDeBloqueo = [];
    stockGuardado = new Map();
    movimientos = [];
    ventasGuardadas = [];
    fallarAlRegistrarMovimiento = false;

    const repoProductos = {
      buscarPorIdParaActualizar: async (id: number) => {
        ordenDeBloqueo.push(id);
        return productos.get(id) ?? null;
      },
      guardarStock: async (p: Producto) => {
        stockGuardado.set(p.id!, p.stock);
      },
    } as unknown as ProductosRepository;
    const repoInventario = {
      registrar: async (m: MovimientoInventario) => {
        if (fallarAlRegistrarMovimiento)
          throw new Error('fallo de base de datos');
        movimientos.push(m);
        return m;
      },
    } as unknown as InventarioRepository;
    const repoVentas = {
      crear: async (v: Venta) => {
        v.confirmarGuardado(ventasGuardadas.length + 1, new Date());
        ventasGuardadas.push(v);
        return v;
      },
      buscarPorId: async () => null,
      listar: async () => [],
      resumir: async () => ({ cantidadVentas: 0, totalVendido: '0.00' }),
    } as unknown as VentasRepository;

    servicio = new VentasService(
      pool,
      repoProductos,
      repoInventario,
      repoVentas,
    );
  });

  const nadaGuardado = () => {
    expect(ventasGuardadas).toHaveLength(0);
    expect(movimientos).toHaveLength(0);
    expect(stockGuardado.size).toBe(0);
  };

  describe('venta válida', () => {
    it('ejemplo del documento: 3 botellas a S/ 2.00 dan total S/ 6.00 y stock 7', async () => {
      const venta = await registrarComo({
        items: [{ productoId: 1, cantidad: 3 }],
      });

      expect(venta.id).toBe(1);
      expect(venta.total).toBe('6.00');
      expect(stockGuardado.get(1)).toBe(7);
      expect(movimientos).toHaveLength(1);
      expect(movimientos[0]).toMatchObject({
        productoId: 1,
        tipo: 'SALIDA',
        cantidad: 3,
        ventaId: 1,
      });
      expect(sentencias).toEqual(['BEGIN', 'COMMIT']);
    });

    it('varios productos: total, un movimiento SALIDA por producto y stock de cada uno', async () => {
      const venta = await registrarComo({
        items: [
          { productoId: 1, cantidad: 3 },
          { productoId: 2, cantidad: 2 },
        ],
      });
      expect(venta.total).toBe('15.00');
      expect(movimientos.map((m) => [m.productoId, m.cantidad])).toEqual([
        [1, 3],
        [2, 2],
      ]);
      expect(stockGuardado.get(1)).toBe(7);
      expect(stockGuardado.get(2)).toBe(3);
    });

    it('usa el precio del catálogo, no uno enviado por el cliente', async () => {
      const dto = { items: [{ productoId: 1, cantidad: 1, precio: 0.01 }] };
      const venta = await registrarComo(dto as never);
      expect(venta.detalles[0].precioVendido).toBe('2.00');
    });

    it('permite vender exactamente todo el stock', async () => {
      await registrarComo({ items: [{ productoId: 3, cantidad: 1 }] });
      expect(stockGuardado.get(3)).toBe(0);
    });

    it('suma las cantidades si el mismo producto se repite en el pedido', async () => {
      const venta = await registrarComo({
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 1, cantidad: 3 },
        ],
      });
      expect(venta.detalles).toHaveLength(1);
      expect(venta.detalles[0].cantidad).toBe(5);
      expect(venta.total).toBe('10.00');
      expect(movimientos).toHaveLength(1);
    });

    it('bloquea los productos en orden de id pero conserva el orden del pedido', async () => {
      const venta = await registrarComo({
        items: [
          { productoId: 3, cantidad: 1 },
          { productoId: 1, cantidad: 1 },
          { productoId: 2, cantidad: 1 },
        ],
      });
      expect(ordenDeBloqueo).toEqual([1, 2, 3]);
      expect(venta.detalles.map((d) => d.productoId)).toEqual([3, 1, 2]);
    });
  });

  describe('pedido que supera el stock', () => {
    it('lo rechaza con ReglaNegocioError, hace ROLLBACK y no guarda nada', async () => {
      await expect(
        registrarComo({ items: [{ productoId: 1, cantidad: 11 }] }),
      ).rejects.toThrow(/Stock insuficiente/);
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      nadaGuardado();
    });

    it('si el segundo producto no alcanza, tampoco se guarda el primero', async () => {
      await expect(
        registrarComo({
          items: [
            { productoId: 1, cantidad: 2 },
            { productoId: 3, cantidad: 2 },
          ],
        }),
      ).rejects.toBeInstanceOf(ReglaNegocioError);
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      nadaGuardado();
    });
  });

  describe('cantidad incorrecta', () => {
    it.each([0, -1, 1.5, NaN])(
      'rechaza la cantidad %s sin guardar nada',
      async (cantidad) => {
        await expect(
          registrarComo({ items: [{ productoId: 1, cantidad }] }),
        ).rejects.toBeInstanceOf(ReglaNegocioError);
        expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
        nadaGuardado();
      },
    );
  });

  describe('error durante el guardado', () => {
    it('hace ROLLBACK y no confirma si falla el registro del movimiento', async () => {
      fallarAlRegistrarMovimiento = true;
      await expect(
        registrarComo({ items: [{ productoId: 1, cantidad: 3 }] }),
      ).rejects.toThrow('fallo de base de datos');
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      expect(sentencias).not.toContain('COMMIT');
    });
  });

  describe('otras reglas', () => {
    it('lanza NotFound si un producto no existe', async () => {
      await expect(
        registrarComo({ items: [{ productoId: 99, cantidad: 1 }] }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(sentencias).toEqual(['BEGIN', 'ROLLBACK']);
      nadaGuardado();
    });

    it('rechaza productos desactivados', async () => {
      await expect(
        registrarComo({ items: [{ productoId: 4, cantidad: 1 }] }),
      ).rejects.toThrow(/desactivado/);
      nadaGuardado();
    });

    it('rechaza una venta sin productos', async () => {
      await expect(registrarComo({ items: [] })).rejects.toThrow(
        /al menos un producto/,
      );
      nadaGuardado();
    });
  });

  describe('consultas', () => {
    it('obtener lanza NotFound si la venta no existe', async () => {
      await expect(servicio.obtener(5)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('listar rechaza un rango de fechas invertido', async () => {
      await expect(
        servicio.listar({ desde: '2026-10-28', hasta: '2026-10-01' }),
      ).rejects.toThrow(/no puede ser posterior/);
    });

    it('listar devuelve las ventas junto con el resumen', async () => {
      await expect(servicio.listar({})).resolves.toEqual({
        ventas: [],
        cantidadVentas: 0,
        totalVendido: '0.00',
      });
    });
  });
});
