import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriasService } from '../categorias/categorias.service.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { ActualizarProductoDto } from './dto/actualizar-producto.dto.js';
import { CrearProductoDto } from './dto/crear-producto.dto.js';
import { Producto } from './producto.js';
import {
  ProductosRepository,
  type FiltroProductos,
} from './productos.repository.js';

@Injectable()
export class ProductosService {
  constructor(
    private readonly repositorio: ProductosRepository,
    private readonly categorias: CategoriasService,
  ) {}

  async crear(dto: CrearProductoDto, idUsuario: number): Promise<Producto> {
    const producto = new Producto({
      codigo: dto.codigo,
      nombre: dto.nombre,
      precio: dto.precio,
      stockMinimo: dto.stockMinimo,
    });
    if (dto.idCategoria !== undefined && dto.idCategoria !== null) {
      await this.asignarCategoria(producto, dto.idCategoria);
    }
    if (await this.repositorio.buscarPorCodigo(producto.codigo)) {
      throw new ReglaNegocioError(
        `Ya existe un producto con el código "${producto.codigo}"`,
      );
    }
    return this.repositorio.crear(producto, idUsuario);
  }

  listar(filtro: FiltroProductos = {}): Promise<Producto[]> {
    return this.repositorio.listar(filtro);
  }

  listarStockBajo(): Promise<Producto[]> {
    return this.repositorio.listarStockBajo();
  }

  async obtener(id: number): Promise<Producto> {
    const producto = await this.repositorio.buscarPorId(id);
    if (!producto) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }
    return producto;
  }

  async actualizar(id: number, dto: ActualizarProductoDto): Promise<Producto> {
    const producto = await this.obtener(id);
    if (dto.nombre !== undefined) producto.cambiarNombre(dto.nombre);
    if (dto.precio !== undefined) producto.cambiarPrecio(dto.precio);
    if (dto.stockMinimo !== undefined)
      producto.cambiarStockMinimo(dto.stockMinimo);
    if (dto.idCategoria === null) producto.cambiarCategoria(null);
    else if (dto.idCategoria !== undefined)
      await this.asignarCategoria(producto, dto.idCategoria);
    await this.repositorio.actualizar(producto);
    return producto;
  }

  /**
   * Valida que la categoría exista y esté activa, y la asigna al producto.
   * @throws {ReglaNegocioError} Si la categoría no puede asignarse.
   */
  private async asignarCategoria(producto: Producto, idCategoria: number) {
    const categoria = await this.categorias.obtenerAsignable(idCategoria);
    producto.cambiarCategoria(categoria.id!, categoria.nombre);
  }

  /** Los productos no se borran: se desactivan para conservar el historial. */
  async desactivar(id: number): Promise<Producto> {
    const producto = await this.obtener(id);
    producto.desactivar();
    await this.repositorio.actualizar(producto);
    return producto;
  }

  async activar(id: number): Promise<Producto> {
    const producto = await this.obtener(id);
    producto.activar();
    await this.repositorio.actualizar(producto);
    return producto;
  }
}
