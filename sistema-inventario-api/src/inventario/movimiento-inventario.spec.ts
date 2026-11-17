import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { MovimientoInventario } from './movimiento-inventario.js';

describe('MovimientoInventario', () => {
  describe('entrada', () => {
    it('crea una ENTRADA sin venta y con efecto positivo en el stock', () => {
      const m = MovimientoInventario.entrada(1, 12);
      expect(m.tipo).toBe('ENTRADA');
      expect(m.esEntrada()).toBe(true);
      expect(m.esSalida()).toBe(false);
      expect(m.ventaId).toBeNull();
      expect(m.efectoEnStock()).toBe(12);
    });

    it('no puede estar ligada a una venta', () => {
      expect(
        () =>
          new MovimientoInventario({
            productoId: 1,
            tipo: 'ENTRADA',
            cantidad: 1,
            ventaId: 3,
          }),
      ).toThrow(/no puede estar ligada a una venta/);
    });
  });

  describe('salida', () => {
    it('crea una SALIDA ligada a su venta y con efecto negativo en el stock', () => {
      const m = MovimientoInventario.salida(1, 3, 10);
      expect(m.tipo).toBe('SALIDA');
      expect(m.ventaId).toBe(10);
      expect(m.efectoEnStock()).toBe(-3);
    });

    it('exige una venta', () => {
      expect(
        () =>
          new MovimientoInventario({
            productoId: 1,
            tipo: 'SALIDA',
            cantidad: 1,
          }),
      ).toThrow(/ligada a una venta/);
    });
  });

  describe('validaciones', () => {
    it.each([0, -1, 1.5, NaN])('rechaza la cantidad %s', (cantidad) => {
      expect(() => MovimientoInventario.entrada(1, cantidad)).toThrow(
        ReglaNegocioError,
      );
    });

    it.each([0, -2, 1.5, NaN])('rechaza el producto %s', (productoId) => {
      expect(() => MovimientoInventario.entrada(productoId, 1)).toThrow(
        /producto válido/,
      );
    });

    it('rechaza un tipo desconocido', () => {
      expect(
        () =>
          new MovimientoInventario({
            productoId: 1,
            tipo: 'AJUSTE' as 'ENTRADA',
            cantidad: 1,
          }),
      ).toThrow(/ENTRADA o SALIDA/);
    });
  });

  describe('persistencia', () => {
    it('confirmarGuardado asigna id y fecha una sola vez', () => {
      const m = MovimientoInventario.entrada(1, 5);
      const fecha = new Date('2026-10-28T12:00:00Z');
      m.confirmarGuardado(9, fecha);
      expect(m.id).toBe(9);
      expect(m.fecha).toEqual(fecha);
      expect(() => m.confirmarGuardado(10, fecha)).toThrow(ReglaNegocioError);
    });

    it('desdeFila reconstruye el movimiento con los datos del producto', () => {
      const fecha = new Date('2026-10-28T12:00:00Z');
      const m = MovimientoInventario.desdeFila({
        id: 4,
        id_producto: 2,
        tipo: 'SALIDA',
        cantidad: 3,
        fecha,
        id_venta: 7,
        producto_codigo: 'AGUA',
        producto_nombre: 'Agua',
      });
      expect(JSON.parse(JSON.stringify(m))).toEqual({
        id: 4,
        productoId: 2,
        productoCodigo: 'AGUA',
        productoNombre: 'Agua',
        tipo: 'SALIDA',
        cantidad: 3,
        fecha: fecha.toISOString(),
        ventaId: 7,
      });
    });
  });
});
