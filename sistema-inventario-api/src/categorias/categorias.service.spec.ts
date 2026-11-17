import { NotFoundException } from '@nestjs/common';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Categoria } from './categoria.js';
import type { CategoriasRepository } from './categorias.repository.js';
import { CategoriasService } from './categorias.service.js';

/** Repositorio en memoria con la misma interfaz que el real. */
class RepositorioEnMemoria {
  readonly categorias = new Map<number, Categoria>();
  private siguienteId = 1;

  async crear(categoria: Categoria) {
    categoria.asignarId(this.siguienteId++);
    this.categorias.set(categoria.id!, categoria);
    return categoria;
  }

  async buscarPorId(id: number) {
    return this.categorias.get(id) ?? null;
  }

  async buscarPorNombre(nombre: string) {
    return (
      [...this.categorias.values()].find(
        (c) => c.nombre.toLowerCase() === nombre.trim().toLowerCase(),
      ) ?? null
    );
  }

  async listar(incluirInactivas = false) {
    return [...this.categorias.values()].filter(
      (c) => incluirInactivas || c.activo,
    );
  }

  async actualizar() {}
}

describe('CategoriasService', () => {
  let repositorio: RepositorioEnMemoria;
  let servicio: CategoriasService;
  const ID_OPERADOR = 1;

  beforeEach(() => {
    repositorio = new RepositorioEnMemoria();
    servicio = new CategoriasService(
      repositorio as unknown as CategoriasRepository,
    );
  });

  it('crea una categoría y le asigna id', async () => {
    const c = await servicio.crear(
      { nombre: 'Bebidas', descripcion: 'Gaseosas y aguas' },
      ID_OPERADOR,
    );
    expect(c.id).toBe(1);
    expect(c.descripcion).toBe('Gaseosas y aguas');
  });

  it('no permite nombres repetidos aunque cambien mayúsculas', async () => {
    await servicio.crear({ nombre: 'Bebidas' }, ID_OPERADOR);
    await expect(
      servicio.crear({ nombre: 'BEBIDAS' }, ID_OPERADOR),
    ).rejects.toThrow(ReglaNegocioError);
  });

  it('al renombrar, valida duplicados contra las demás pero no contra sí misma', async () => {
    const a = await servicio.crear({ nombre: 'Abarrotes' }, ID_OPERADOR);
    await servicio.crear({ nombre: 'Limpieza' }, ID_OPERADOR);
    await expect(
      servicio.actualizar(a.id!, { nombre: 'limpieza' }),
    ).rejects.toThrow(/Ya existe/);
    const renombrada = await servicio.actualizar(a.id!, {
      nombre: 'ABARROTES',
    });
    expect(renombrada.nombre).toBe('ABARROTES');
  });

  it('desactivar la oculta del listado normal y obtenerAsignable la rechaza', async () => {
    const c = await servicio.crear({ nombre: 'Temporada' }, ID_OPERADOR);
    await servicio.desactivar(c.id!);
    expect(await servicio.listar()).toHaveLength(0);
    expect(await servicio.listar(true)).toHaveLength(1);
    await expect(servicio.obtenerAsignable(c.id!)).rejects.toThrow(
      /desactivada/,
    );
    await servicio.activar(c.id!);
    expect((await servicio.obtenerAsignable(c.id!)).nombre).toBe('Temporada');
  });

  it('obtener lanza NotFound y obtenerAsignable un error de negocio si no existe', async () => {
    await expect(servicio.obtener(9)).rejects.toThrow(NotFoundException);
    await expect(servicio.obtenerAsignable(9)).rejects.toThrow(
      ReglaNegocioError,
    );
  });
});
