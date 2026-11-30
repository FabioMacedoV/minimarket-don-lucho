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

/** Reglas de negocio del catálogo de productos. */
@Injectable()
export class ProductosService {
  constructor(
    private readonly repositorio: ProductosRepository,
    private readonly categorias: CategoriasService,
  ) {}

  /**
   * Registra un producto con stock 0 (el stock entra con movimientos de inventario).
   * @param dto Datos validados.
   * @param idUsuario Usuario de la sesión (auditoría).
   * @returns El producto creado.
   * @throws {ReglaNegocioError} Si el código existe o la categoría no es asignable.
   */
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

  /** @returns Productos según el filtro. */
  listar(filtro: FiltroProductos = {}): Promise<Producto[]> {
    return this.repositorio.listar(filtro);
  }

  /** @returns Productos activos con stock igual o inferior al mínimo. */
  listarStockBajo(): Promise<Producto[]> {
    return this.repositorio.listarStockBajo();
  }

  /** @throws {NotFoundException} Si no existe. */
  async obtener(id: number): Promise<Producto> {
    const producto = await this.repositorio.buscarPorId(id);
    if (!producto) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }
    return producto;
  }

  /**
   * Edita nombre, precio, stock mínimo y categoría (nunca código ni stock).
   * @throws {NotFoundException} Si no existe.
   * @throws {ReglaNegocioError} Si algún dato no es válido.
   */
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

  /** Vuelve a ofrecer el producto en ventas y entradas. */
  async activar(id: number): Promise<Producto> {
    const producto = await this.obtener(id);
    producto.activar();
    await this.repositorio.actualizar(producto);
    return producto;
  }
}
