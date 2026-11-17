import { productoApi } from '../../testing/muestras';
import { Producto } from './producto';

describe('Producto', () => {
  it('se construye desde la respuesta de la API', () => {
    const p = Producto.desdeApi(
      productoApi({ id: 7, codigo: 'ARR', nombre: 'Arroz', precio: '4.50' }),
    );
    expect(p.id).toBe(7);
    expect(p.codigo).toBe('ARR');
    expect(p.precio).toBe('4.50');
    expect(p.precioCentimos).toBe(450);
    expect(p.precioFormateado).toBe('S/ 4.50');
    expect(p.etiqueta).toBe('ARR — Arroz');
  });

  describe('tieneStockBajo', () => {
    it.each([
      [5, 5, true],
      [4, 5, true],
      [6, 5, false],
      [0, 0, true],
    ])('stock %i con mínimo %i → %s', (stock, stockMinimo, esperado) => {
      expect(Producto.desdeApi(productoApi({ stock, stockMinimo })).tieneStockBajo()).toBe(
        esperado,
      );
    });
  });

  describe('hayStockPara', () => {
    const p = Producto.desdeApi(productoApi({ stock: 5 }));

    it('acepta cantidades enteras hasta el stock disponible', () => {
      expect(p.hayStockPara(1)).toBe(true);
      expect(p.hayStockPara(5)).toBe(true);
    });

    it.each([6, 0, -1, 1.5, NaN])('rechaza %s', (cantidad) => {
      expect(p.hayStockPara(cantidad)).toBe(false);
    });
  });

  describe('estaDisponibleParaVenta', () => {
    it('requiere estar activo y tener stock', () => {
      expect(Producto.desdeApi(productoApi({ stock: 1 })).estaDisponibleParaVenta()).toBe(true);
      expect(Producto.desdeApi(productoApi({ stock: 0 })).estaDisponibleParaVenta()).toBe(false);
      expect(
        Producto.desdeApi(productoApi({ stock: 9, activo: false })).estaDisponibleParaVenta(),
      ).toBe(false);
    });
  });
});
