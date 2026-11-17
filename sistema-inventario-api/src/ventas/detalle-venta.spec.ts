import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { DetalleVenta } from './detalle-venta.js';

describe('DetalleVenta', () => {
  it('calcula el subtotal como cantidad × precio vendido', () => {
    const d = new DetalleVenta({
      productoId: 1,
      cantidad: 3,
      precioVendido: '2.00',
    });
    expect(d.precioVendido).toBe('2.00');
    expect(d.subtotal).toBe('6.00');
    expect(d.subtotalCentimos).toBe(600);
  });

  it('no acumula errores de punto flotante', () => {
    expect(
      new DetalleVenta({ productoId: 1, cantidad: 3, precioVendido: '0.10' })
        .subtotal,
    ).toBe('0.30');
    expect(
      new DetalleVenta({ productoId: 1, cantidad: 3, precioVendido: 19.99 })
        .subtotal,
    ).toBe('59.97');
  });

  it.each([0, -1, 1.5, NaN])('rechaza la cantidad %s', (cantidad) => {
    expect(
      () => new DetalleVenta({ productoId: 1, cantidad, precioVendido: 1 }),
    ).toThrow(ReglaNegocioError);
  });

  it('rechaza producto inválido y precios negativos o con más de 2 decimales', () => {
    expect(
      () => new DetalleVenta({ productoId: 0, cantidad: 1, precioVendido: 1 }),
    ).toThrow(/producto válido/);
    expect(
      () => new DetalleVenta({ productoId: 1, cantidad: 1, precioVendido: -1 }),
    ).toThrow(ReglaNegocioError);
    expect(
      () =>
        new DetalleVenta({
          productoId: 1,
          cantidad: 1,
          precioVendido: '1.234',
        }),
    ).toThrow(ReglaNegocioError);
  });

  it('desdeFila convierte el numeric de pg y toJSON expone montos como texto', () => {
    const d = DetalleVenta.desdeFila({
      id: 5,
      venta_id: 2,
      producto_id: 1,
      cantidad: 2,
      precio_vendido: '4.50',
      producto_codigo: 'ARR',
      producto_nombre: 'Arroz',
    });
    expect(JSON.parse(JSON.stringify(d))).toEqual({
      id: 5,
      productoId: 1,
      productoCodigo: 'ARR',
      productoNombre: 'Arroz',
      cantidad: 2,
      precioVendido: '4.50',
      subtotal: '9.00',
    });
  });
});
