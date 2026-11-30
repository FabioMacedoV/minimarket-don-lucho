import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Categoria } from './categoria.js';

describe('Categoria', () => {
  it('recorta el nombre, nace activa y sin descripción', () => {
    const c = new Categoria({ nombre: '  Bebidas  ' });
    expect(c.nombre).toBe('Bebidas');
    expect(c.activo).toBe(true);
    expect(c.descripcion).toBeNull();
  });

  it.each(['', '   ', 'x'.repeat(61)])('rechaza el nombre %j', (nombre) => {
    expect(() => new Categoria({ nombre })).toThrow(ReglaNegocioError);
  });

  it('rechaza una descripción de más de 200 caracteres y trata la vacía como null', () => {
    expect(
      () => new Categoria({ nombre: 'A', descripcion: 'x'.repeat(201) }),
    ).toThrow(ReglaNegocioError);
    expect(
      new Categoria({ nombre: 'A', descripcion: '   ' }).descripcion,
    ).toBeNull();
  });

  it('se desactiva y reactiva en lugar de borrarse', () => {
    const c = new Categoria({ nombre: 'Limpieza' });
    c.desactivar();
    expect(c.activo).toBe(false);
    c.activar();
    expect(c.activo).toBe(true);
  });

  it('asignarId solo funciona una vez', () => {
    const c = new Categoria({ nombre: 'A' });
    c.asignarId(3);
    expect(() => c.asignarId(4)).toThrow(ReglaNegocioError);
  });

  it('desdeFila traduce estado y toJSON expone la forma de la API', () => {
    const c = Categoria.desdeFila({
      id: 2,
      nombre: 'Abarrotes',
      descripcion: null,
      estado: false,
    });
    expect(JSON.parse(JSON.stringify(c))).toEqual({
      id: 2,
      nombre: 'Abarrotes',
      descripcion: null,
      activo: false,
    });
  });
});
