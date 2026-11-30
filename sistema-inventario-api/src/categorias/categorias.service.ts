import { Injectable, NotFoundException } from '@nestjs/common';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Categoria } from './categoria.js';
import { CategoriasRepository } from './categorias.repository.js';
import type { ActualizarCategoriaDto } from './dto/actualizar-categoria.dto.js';
import type { CrearCategoriaDto } from './dto/crear-categoria.dto.js';

/** Reglas de negocio del catálogo de categorías. */
@Injectable()
export class CategoriasService {
  constructor(private readonly repositorio: CategoriasRepository) {}

  /**
   * Registra una categoría nueva.
   * @param dto Datos validados de la petición.
   * @param idUsuario Usuario de la sesión (auditoría).
   * @returns La categoría creada.
   * @throws {ReglaNegocioError} Si el nombre ya existe o no es válido.
   */
  async crear(dto: CrearCategoriaDto, idUsuario: number): Promise<Categoria> {
    const categoria = new Categoria({
      nombre: dto.nombre,
      descripcion: dto.descripcion,
    });
    await this.exigirNombreLibre(categoria.nombre);
    return this.repositorio.crear(categoria, idUsuario);
  }

  /**
   * @param incluirInactivas Incluir también las desactivadas.
   * @returns Categorías ordenadas por nombre.
   */
  listar(incluirInactivas = false): Promise<Categoria[]> {
    return this.repositorio.listar(incluirInactivas);
  }

  /**
   * @param id Identificador.
   * @returns La categoría.
   * @throws {NotFoundException} Si no existe.
   */
  async obtener(id: number): Promise<Categoria> {
    const categoria = await this.repositorio.buscarPorId(id);
    if (!categoria) {
      throw new NotFoundException(`No existe la categoría con id ${id}`);
    }
    return categoria;
  }

  /**
   * Comprueba que una categoría pueda asignarse a un producto.
   * @param id Identificador de la categoría.
   * @returns La categoría activa.
   * @throws {ReglaNegocioError} Si no existe o está desactivada.
   */
  async obtenerAsignable(id: number): Promise<Categoria> {
    const categoria = await this.repositorio.buscarPorId(id);
    if (!categoria) {
      throw new ReglaNegocioError(`No existe la categoría con id ${id}`);
    }
    if (!categoria.activo) {
      throw new ReglaNegocioError(
        `La categoría "${categoria.nombre}" está desactivada`,
      );
    }
    return categoria;
  }

  /**
   * Cambia nombre y/o descripción.
   * @throws {NotFoundException} Si no existe.
   * @throws {ReglaNegocioError} Si el nombre nuevo ya existe.
   */
  async actualizar(
    id: number,
    dto: ActualizarCategoriaDto,
  ): Promise<Categoria> {
    const categoria = await this.obtener(id);
    if (dto.nombre !== undefined) {
      // Primero se valida contra las demás y recién después se modifica la entidad.
      await this.exigirNombreLibre(dto.nombre.trim(), id);
      categoria.cambiarNombre(dto.nombre);
    }
    if (dto.descripcion !== undefined) {
      categoria.cambiarDescripcion(dto.descripcion);
    }
    await this.repositorio.actualizar(categoria);
    return categoria;
  }

  /** Las categorías no se borran: se desactivan para conservar la clasificación histórica. */
  async desactivar(id: number): Promise<Categoria> {
    const categoria = await this.obtener(id);
    categoria.desactivar();
    await this.repositorio.actualizar(categoria);
    return categoria;
  }

  async activar(id: number): Promise<Categoria> {
    const categoria = await this.obtener(id);
    categoria.activar();
    await this.repositorio.actualizar(categoria);
    return categoria;
  }

  private async exigirNombreLibre(nombre: string, idPropio?: number) {
    const existente = await this.repositorio.buscarPorNombre(nombre);
    if (existente && existente.id !== idPropio) {
      throw new ReglaNegocioError(
        `Ya existe la categoría "${existente.nombre}"`,
      );
    }
  }
}
