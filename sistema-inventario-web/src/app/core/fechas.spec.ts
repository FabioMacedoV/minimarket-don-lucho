import { formatearDia, formatearFechaHora, hoyEnLima } from './fechas';

describe('fechas', () => {
  describe('hoyEnLima', () => {
    it('usa el día de Lima, no el de UTC', () => {
      // 03:30 UTC del 28 = 22:30 del 27 en Lima.
      expect(hoyEnLima(new Date('2026-10-28T03:30:00Z'))).toBe('2026-10-27');
      expect(hoyEnLima(new Date('2026-10-28T05:00:00Z'))).toBe('2026-10-28');
    });

    it('devuelve el formato AAAA-MM-DD', () => {
      expect(hoyEnLima()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe('formatearFechaHora', () => {
    it('muestra día/mes/año y hora de 24 h en hora de Lima', () => {
      expect(formatearFechaHora(new Date('2026-10-28T03:30:00Z'))).toBe('27/10/2026 22:30');
      expect(formatearFechaHora(new Date('2026-10-28T15:05:00Z'))).toBe('28/10/2026 10:05');
    });

    it('la medianoche se muestra como 00, no 24', () => {
      expect(formatearFechaHora(new Date('2026-10-28T05:00:00Z'))).toBe('28/10/2026 00:00');
    });
  });

  it('formatearDia pasa AAAA-MM-DD a DD/MM/AAAA', () => {
    expect(formatearDia('2026-10-28')).toBe('28/10/2026');
  });
});
