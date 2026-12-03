import { resumenVentasApi } from '../../testing/muestras';
import { ResumenVentas } from './resumen-ventas';

describe('ResumenVentas', () => {
  const resumen = (cambios = {}) => ResumenVentas.desdeApi(resumenVentasApi(cambios));

  it('formatea totales y ticket promedio en soles', () => {
    const r = resumen();
    expect(r.totalFormateado).toBe('S/ 300.00');
    expect(r.ticketPromedioFormateado).toBe('S/ 25.00');
  });

  it('calcula la variación de hoy frente a ayer; sin ventas ayer no hay porcentaje', () => {
    expect(resumen().variacionVsAyer).toBe(20);
    expect(resumen({ ayer: { cantidadVentas: 0, total: '0.00' } }).variacionVsAyer).toBeNull();
  });

  it('una barra por día con el día de la semana, y la de hoy destacada', () => {
    const barras = resumen().barrasPorDia;
    expect(barras).toHaveLength(7);
    expect(barras[0]).toMatchObject({ etiqueta: 'Mar 24', valor: 2000, texto: 'S/ 20.00' });
    expect(barras[2]!.detalle).toBe('0 ventas');
    expect(barras.at(-1)).toMatchObject({ etiqueta: 'Hoy', destacada: true });
  });

  it('categorías con su participación y la hora más concurrida destacada', () => {
    const r = resumen();
    expect(r.barrasCategorias.map((b) => b.detalle)).toEqual(['75% del total', '25% del total']);
    expect(r.barrasPorHora.filter((b) => b.destacada).map((b) => b.etiqueta)).toEqual(['11h']);
  });
});
