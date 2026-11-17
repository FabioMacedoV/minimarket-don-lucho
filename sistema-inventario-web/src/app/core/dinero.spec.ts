import { aCentimos, deCentimos, formatearSoles } from './dinero';

describe('dinero', () => {
  describe('aCentimos', () => {
    it('convierte sin errores de punto flotante', () => {
      expect(aCentimos('2.00')).toBe(200);
      expect(aCentimos('0.10')).toBe(10);
      expect(aCentimos(19.99)).toBe(1999);
      expect(aCentimos(0.3)).toBe(30);
      expect(aCentimos('5')).toBe(500);
      expect(aCentimos('7.5')).toBe(750);
    });

    it.each(['-1', 'abc', '1.234', '', '1,5'])('rechaza "%s"', (monto) => {
      expect(() => aCentimos(monto)).toThrow(/Monto inválido/);
    });
  });

  it('deCentimos devuelve siempre dos decimales', () => {
    expect(deCentimos(1999)).toBe('19.99');
    expect(deCentimos(600)).toBe('6.00');
    expect(deCentimos(0)).toBe('0.00');
  });

  it('formatearSoles agrega prefijo y separador de miles', () => {
    expect(formatearSoles(600)).toBe('S/ 6.00');
    expect(formatearSoles(123456)).toBe('S/ 1,234.56');
    expect(formatearSoles(100000000)).toBe('S/ 1,000,000.00');
    expect(formatearSoles(5)).toBe('S/ 0.05');
  });
});
