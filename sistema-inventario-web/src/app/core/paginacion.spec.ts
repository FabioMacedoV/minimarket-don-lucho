import { signal } from '@angular/core';
import { Paginador } from './paginacion';

describe('Paginador', () => {
  const numeros = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it('divide la lista en páginas y calcula el rango visible', () => {
    const p = new Paginador(signal(numeros(23)));
    expect(p.totalPaginas()).toBe(3);
    expect(p.elementos()).toEqual(numeros(10));
    p.siguiente();
    expect(p.elementos()[0]).toBe(11);
    p.irA(3);
    expect(p.elementos()).toEqual([21, 22, 23]);
    expect([p.desde(), p.hasta()]).toEqual([21, 23]);
  });

  it('no sale de rango con anterior, siguiente o irA', () => {
    const p = new Paginador(signal(numeros(15)));
    p.anterior();
    expect(p.pagina()).toBe(1);
    p.irA(99);
    expect(p.pagina()).toBe(2);
    p.siguiente();
    expect(p.pagina()).toBe(2);
  });

  it('si la lista se achica, se ajusta a la última página disponible', () => {
    const fuente = signal(numeros(40));
    const p = new Paginador(fuente);
    p.irA(4);
    fuente.set(numeros(12));
    expect(p.pagina()).toBe(2);
    expect(p.elementos()).toEqual([11, 12]);
  });

  it('al cambiar el tamaño vuelve a la primera página', () => {
    const p = new Paginador(signal(numeros(60)));
    p.irA(3);
    p.cambiarTamano(25);
    expect(p.pagina()).toBe(1);
    expect(p.totalPaginas()).toBe(3);
  });

  it('muestra primera, última y vecinas de la actual con saltos', () => {
    const p = new Paginador(signal(numeros(100)));
    p.irA(5);
    expect(p.botones()).toEqual([1, null, 4, 5, 6, null, 10]);
  });

  it('con una lista vacía muestra 0 registros y una página', () => {
    const p = new Paginador(signal<number[]>([]));
    expect([p.total(), p.desde(), p.hasta(), p.totalPaginas()]).toEqual([0, 0, 0, 1]);
    expect(p.necesitaControles()).toBe(false);
  });
});
