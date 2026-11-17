import { listadoVentasApi, ventaApi } from '../../testing/muestras';
import { ListadoVentas, Venta } from './venta';

describe('Venta', () => {
  it('se construye desde la API con fecha, detalles y montos formateados', () => {
    const v = Venta.desdeApi(ventaApi({ id: 4, total: '1234.50' }));
    expect(v.id).toBe(4);
    expect(v.fecha).toBeInstanceOf(Date);
    expect(v.totalFormateado).toBe('S/ 1,234.50');
    expect(v.detalles).toHaveLength(1);
    expect(v.detalles[0].productoNombre).toBe('Agua 500 ml');
    expect(v.detalles[0].precioVendidoFormateado).toBe('S/ 2.00');
    expect(v.detalles[0].subtotalFormateado).toBe('S/ 6.00');
  });
});

describe('ListadoVentas', () => {
  it('reúne las ventas con el resumen del filtro', () => {
    const l = ListadoVentas.desdeApi(
      listadoVentasApi({
        ventas: [ventaApi({ id: 2 }), ventaApi({ id: 1 })],
        totalVendido: '12.00',
      }),
    );
    expect(l.ventas.map((v) => v.id)).toEqual([2, 1]);
    expect(l.cantidadVentas).toBe(2);
    expect(l.totalVendidoFormateado).toBe('S/ 12.00');
  });
});
