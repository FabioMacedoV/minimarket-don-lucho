import { LimitadorIntentos } from './limitador-intentos.js';

describe('LimitadorIntentos', () => {
  let ahora: number;
  let limitador: LimitadorIntentos;

  beforeEach(() => {
    ahora = 1_000_000;
    limitador = new LimitadorIntentos(3, 60_000, () => ahora);
  });

  it('no bloquea mientras no se llegue al máximo de fallos', () => {
    limitador.registrarFallo('ana');
    limitador.registrarFallo('ana');
    expect(limitador.estaBloqueado('ana')).toBe(false);
  });

  it('bloquea al llegar al máximo de fallos', () => {
    for (let i = 0; i < 3; i++) limitador.registrarFallo('ana');
    expect(limitador.estaBloqueado('ana')).toBe(true);
  });

  it('cuenta cada usuario por separado', () => {
    for (let i = 0; i < 3; i++) limitador.registrarFallo('ana');
    expect(limitador.estaBloqueado('luis')).toBe(false);
  });

  it('el bloqueo termina cuando pasa la ventana de tiempo', () => {
    for (let i = 0; i < 3; i++) limitador.registrarFallo('ana');
    ahora += 60_001;
    expect(limitador.estaBloqueado('ana')).toBe(false);
  });

  it('reiniciar borra los fallos acumulados', () => {
    for (let i = 0; i < 3; i++) limitador.registrarFallo('ana');
    limitador.reiniciar('ana');
    expect(limitador.estaBloqueado('ana')).toBe(false);
  });
});
