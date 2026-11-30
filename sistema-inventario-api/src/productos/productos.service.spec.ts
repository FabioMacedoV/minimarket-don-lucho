import { NotFoundException } from '@nestjs/common';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Producto } from './producto.js';
import {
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
}

describe('ProductosService', () => {
  let repositorio: RepositorioEnMemoria;
  let servicio: ProductosService;
  // Toda operación queda auditada con el usuario que la registra (id_usuario).
  const ID_OPERADOR = 1;
  const crearComo = (dto: Parameters<ProductosService['crear']>[0]) =>
    servicio.crear(dto, ID_OPERADOR);

  beforeEach(() => {
    repositorio = new RepositorioEnMemoria();
    servicio = new ProductosService(
      repositorio as unknown as ProductosRepository,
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
});
