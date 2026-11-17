import { movimientoApi } from '../../testing/muestras';
import { MovimientoInventario } from './movimiento-inventario';

describe('MovimientoInventario', () => {
  it('convierte la fecha de texto ISO a Date', () => {
    const m = MovimientoInventario.desdeApi(movimientoApi({ fecha: '2026-10-28T15:00:00.000Z' }));
    expect(m.fecha).toBeInstanceOf(Date);
    expect(m.fecha.toISOString()).toBe('2026-10-28T15:00:00.000Z');
  });

  it('una entrada suma al stock', () => {
    const m = MovimientoInventario.desdeApi(movimientoApi({ tipo: 'ENTRADA', cantidad: 12 }));
    expect(m.esEntrada()).toBe(true);
    expect(m.efectoEnStock()).toBe(12);
    expect(m.etiquetaTipo).toBe('Entrada');
  });

  it('una salida resta del stock y conserva la venta de origen', () => {
    const m = MovimientoInventario.desdeApi(
      movimientoApi({ tipo: 'SALIDA', cantidad: 3, ventaId: 9 }),
    );
    expect(m.esEntrada()).toBe(false);
    expect(m.efectoEnStock()).toBe(-3);
    expect(m.etiquetaTipo).toBe('Salida');
    expect(m.ventaId).toBe(9);
  });

  it('tolera respuestas sin código ni nombre de producto', () => {
    const m = MovimientoInventario.desdeApi(
      movimientoApi({ productoCodigo: undefined, productoNombre: undefined }),
    );
    expect(m.productoCodigo).toBe('');
    expect(m.productoNombre).toBe('');
  });
});
