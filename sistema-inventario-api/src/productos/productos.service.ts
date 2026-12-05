import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriasService } from '../categorias/categorias.service.js';
import {
  formatearCodigoInterno,
  prefijoCodigoInterno,
} from '../common/codigo-barras.js';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { ActualizarProductoDto } from './dto/actualizar-producto.dto.js';
import { CrearProductoDto } from './dto/crear-producto.dto.js';
import { Producto } from './producto.js';
import type { Categoria } from '../categorias/categoria.js';
import {
  CodigoDuplicadoError,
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
   * El código es el de barras del empaque; si no viene, se genera uno interno con el
   * prefijo de la categoría (`BEB-007`) o `INT-…` si no tiene categoría.
   * @param dto Datos validados.
   * @param idUsuario Usuario de la sesión (auditoría).
   * @returns El producto creado.
   * @throws {ReglaNegocioError} Si el código existe o no es válido, o la categoría no es asignable.
   */
  async crear(dto: CrearProductoDto, idUsuario: number): Promise<Producto> {
    const categoria =
      dto.idCategoria === undefined || dto.idCategoria === null
        ? null
        : await this.categorias.obtenerAsignable(dto.idCategoria);
    const codigoEscrito = dto.codigo?.trim() ?? '';

    if (codigoEscrito === '') {
      return this.crearConCodigoInterno(dto, categoria, idUsuario);
    }
    const producto = this.construir(dto, codigoEscrito, categoria);
    if (await this.repositorio.buscarPorCodigo(producto.codigo)) {
      throw new ReglaNegocioError(
        `Ya existe un producto con el código "${producto.codigo}"`,
      );
    }
    return this.repositorio.crear(producto, idUsuario);
  }

  /**
   * Genera el siguiente código interno libre y crea el producto. Si otra persona tomó
   * ese mismo número al mismo tiempo (código duplicado), reintenta con el siguiente.
   */
  private async crearConCodigoInterno(
    dto: CrearProductoDto,
    categoria: Categoria | null,
    idUsuario: number,
  ): Promise<Producto> {
    const prefijo = prefijoCodigoInterno(categoria?.nombre ?? null);
    for (let intento = 1; ; intento++) {
      const numero = await this.repositorio.siguienteNumeroInterno(prefijo);
      const producto = this.construir(
        dto,
        formatearCodigoInterno(prefijo, numero),
        categoria,
      );
      try {
        return await this.repositorio.crear(producto, idUsuario);
      } catch (error) {
        if (!(error instanceof CodigoDuplicadoError) || intento >= 3) {
          throw error;
        }
      }
    }
  }

  private construir(
    dto: CrearProductoDto,
    codigo: string,
    categoria: Categoria | null,
  ): Producto {
    const producto = new Producto({
      codigo,
      nombre: dto.nombre,
      precio: dto.precio,
      stockMinimo: dto.stockMinimo,
    });
    if (categoria) producto.cambiarCategoria(categoria.id!, categoria.nombre);
    return producto;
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
