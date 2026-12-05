import { NotFoundException } from '@nestjs/common';
import { Categoria } from '../categorias/categoria.js';
import type { CategoriasService } from '../categorias/categorias.service.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Producto } from './producto.js';
import {
  CodigoDuplicadoError,
  ProductosRepository,
  type FiltroProductos,
} from './productos.repository.js';
import { ProductosService } from './productos.service.js';

/** Repositorio en memoria con la misma interfaz que el real. */
class RepositorioEnMemoria {
  readonly productos = new Map<number, Producto>();
  private siguienteId = 1;

  async crear(producto: Producto) {
    producto.asignarId(this.siguienteId++);
    this.productos.set(producto.id!, producto);
    return producto;
  }

  async buscarPorId(id: number) {
    return this.productos.get(id) ?? null;
  }

  async buscarPorCodigo(codigo: string) {
    return (
      [...this.productos.values()].find((p) => p.codigo === codigo) ?? null
    );
  }

  async listar(filtro: FiltroProductos = {}) {
    return [...this.productos.values()].filter(
      (p) => filtro.incluirInactivos || p.activo,
    );
  }

  async listarStockBajo() {
    return [...this.productos.values()].filter(
      (p) => p.activo && p.tieneStockBajo(),
    );
  }

  async actualizar() {}

  async siguienteNumeroInterno(prefijo: string) {
    const usados = [...this.productos.values()]
      .map((p) => new RegExp(`^${prefijo}-(\\d+)$`).exec(p.codigo)?.[1])
      .filter((n): n is string => n !== undefined)
      .map(Number);
    return Math.max(0, ...usados) + 1;
  }
}

describe('ProductosService', () => {
  let repositorio: RepositorioEnMemoria;
  let categorias: Map<number, Categoria>;
  let servicio: ProductosService;
  // Toda operación queda auditada con el usuario que la registra (id_usuario).
  const ID_OPERADOR = 1;
  const crearComo = (dto: Parameters<ProductosService['crear']>[0]) =>
    servicio.crear(dto, ID_OPERADOR);

  beforeEach(() => {
    repositorio = new RepositorioEnMemoria();
    categorias = new Map([
      [1, new Categoria({ id: 1, nombre: 'Bebidas' })],
      [2, new Categoria({ id: 2, nombre: 'Antigua', activo: false })],
    ]);
    const servicioCategorias = {
      obtenerAsignable: async (id: number) => {
        const categoria = categorias.get(id);
        if (!categoria)
          throw new ReglaNegocioError(`No existe la categoría con id ${id}`);
        if (!categoria.activo)
          throw new ReglaNegocioError(
            `La categoría "${categoria.nombre}" está desactivada`,
          );
        return categoria;
      },
    } as unknown as CategoriasService;
    servicio = new ProductosService(
      repositorio as unknown as ProductosRepository,
      servicioCategorias,
    );
  });

  it('crea un producto con stock 0 y le asigna id', async () => {
    const p = await crearComo({
      codigo: 'AGUA',
      nombre: 'Agua',
      precio: 2,
    });
    expect(p.id).toBe(1);
    expect(p.stock).toBe(0);
    expect(p.precio).toBe('2.00');
  });

  it('rechaza un código duplicado', async () => {
    await crearComo({ codigo: 'AGUA', nombre: 'Agua', precio: 2 });
    await expect(
      crearComo({ codigo: ' AGUA ', nombre: 'Otra', precio: 3 }),
    ).rejects.toThrow(/Ya existe un producto con el código "AGUA"/);
    expect(repositorio.productos.size).toBe(1);
  });

  it('rechaza un precio negativo sin guardar nada', async () => {
    await expect(
      crearComo({ codigo: 'X', nombre: 'X', precio: -1 }),
    ).rejects.toThrow(ReglaNegocioError);
    expect(repositorio.productos.size).toBe(0);
  });

  it('obtener lanza NotFound si no existe', async () => {
    await expect(servicio.obtener(99)).rejects.toThrow(NotFoundException);
  });

  it('actualiza solo los campos enviados', async () => {
    await crearComo({
      codigo: 'A',
      nombre: 'Arroz',
      precio: 4,
      stockMinimo: 2,
    });
    const p = await servicio.actualizar(1, { precio: 4.5 });
    expect(p.precio).toBe('4.50');
    expect(p.nombre).toBe('Arroz');
    expect(p.stockMinimo).toBe(2);
  });

  it('actualizar con valores inválidos lanza ReglaNegocioError', async () => {
    await crearComo({ codigo: 'A', nombre: 'Arroz', precio: 4 });
    await expect(servicio.actualizar(1, { stockMinimo: -3 })).rejects.toThrow(
      ReglaNegocioError,
    );
  });

  it('desactiva en lugar de borrar y oculta del listado por defecto', async () => {
    await crearComo({ codigo: 'A', nombre: 'Arroz', precio: 4 });
    await servicio.desactivar(1);
    expect(await servicio.listar()).toHaveLength(0);
    expect(await servicio.listar({ incluirInactivos: true })).toHaveLength(1);
    expect(repositorio.productos.size).toBe(1);
  });

  it('reactiva un producto desactivado', async () => {
    await crearComo({ codigo: 'A', nombre: 'Arroz', precio: 4 });
    await servicio.desactivar(1);
    const p = await servicio.activar(1);
    expect(p.activo).toBe(true);
  });

  it('lista solo los productos activos con stock bajo', async () => {
    await crearComo({
      codigo: 'A',
      nombre: 'Arroz',
      precio: 4,
      stockMinimo: 5,
    });
    await crearComo({ codigo: 'B', nombre: 'Azúcar', precio: 3 });
    const b = await servicio.obtener(2);
    b.aumentarStock(10);
    await crearComo({
      codigo: 'C',
      nombre: 'Café',
      precio: 9,
      stockMinimo: 1,
    });
    await servicio.desactivar(3);
    const bajos = await servicio.listarStockBajo();
    expect(bajos.map((p) => p.codigo)).toEqual(['A']);
  });

  describe('categoría', () => {
    it('crea un producto clasificado en una categoría activa', async () => {
      const p = await crearComo({
        codigo: 'COLA',
        nombre: 'Gaseosa',
        precio: 3,
        idCategoria: 1,
      });
      expect(p.idCategoria).toBe(1);
      expect(p.toJSON()).toMatchObject({
        idCategoria: 1,
        categoria: 'Bebidas',
      });
    });

    it('rechaza una categoría inexistente o desactivada sin guardar nada', async () => {
      await expect(
        crearComo({ codigo: 'X', nombre: 'X', precio: 1, idCategoria: 99 }),
      ).rejects.toThrow(/No existe la categoría/);
      await expect(
        crearComo({ codigo: 'Y', nombre: 'Y', precio: 1, idCategoria: 2 }),
      ).rejects.toThrow(/desactivada/);
      expect(repositorio.productos.size).toBe(0);
    });

    it('al editar puede cambiar la categoría o quitarla con null', async () => {
      const p = await crearComo({
        codigo: 'COLA',
        nombre: 'Gaseosa',
        precio: 3,
      });
      expect(p.idCategoria).toBeNull();
      await servicio.actualizar(p.id!, { idCategoria: 1 });
      expect(p.categoriaNombre).toBe('Bebidas');
      await servicio.actualizar(p.id!, { idCategoria: null });
      expect(p.idCategoria).toBeNull();
      expect(p.categoriaNombre).toBeNull();
    });
  });

  describe('código de barras y código interno', () => {
    it('guarda el código de barras escaneado (EAN-13 válido)', async () => {
      const p = await crearComo({
        codigo: '7750182001397',
        nombre: 'Inca Kola',
        precio: 3,
      });
      expect(p.codigo).toBe('7750182001397');
    });

    it('rechaza un código de barras con el dígito verificador incorrecto', async () => {
      await expect(
        crearComo({
          codigo: '7750182001390',
          nombre: 'Mal escaneado',
          precio: 3,
        }),
      ).rejects.toThrow(/no es válido/);
      expect(repositorio.productos.size).toBe(0);
    });

    it('sin código genera uno interno con el prefijo de la categoría y correlativo', async () => {
      const a = await crearComo({
        nombre: 'Gaseosa',
        precio: 3,
        idCategoria: 1,
      });
      const b = await crearComo({
        codigo: '   ',
        nombre: 'Agua',
        precio: 1,
        idCategoria: 1,
      });
      const c = await crearComo({ nombre: 'Pan suelto', precio: 0.3 });
      expect([a.codigo, b.codigo, c.codigo]).toEqual([
        'BEB-001',
        'BEB-002',
        'INT-001',
      ]);
    });

    it('si dos personas toman el mismo número a la vez, reintenta con el siguiente', async () => {
      const original = repositorio.crear.bind(repositorio);
      let primera = true;
      repositorio.crear = async (producto: Producto) => {
        if (primera) {
          primera = false;
          // Otra caja registró BEB-001 justo antes.
          await original(
            new Producto({ codigo: 'BEB-001', nombre: 'Otro', precio: 1 }),
          );
          throw new CodigoDuplicadoError(producto.codigo);
        }
        return original(producto);
      };
      const p = await crearComo({
        nombre: 'Gaseosa',
        precio: 3,
        idCategoria: 1,
      });
      expect(p.codigo).toBe('BEB-002');
    });
  });
});
