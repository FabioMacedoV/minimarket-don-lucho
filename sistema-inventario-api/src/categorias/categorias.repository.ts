import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import type { Consultable } from '../database/transaccion.js';
import { Categoria, type FilaCategoria } from './categoria.js';

const COLUMNAS = 'id, nombre, descripcion, estado';
const CODIGO_VIOLACION_UNICA = '23505';

/** Capa de persistencia de `categorias`: solo SQL parametrizado, sin reglas de negocio. */
@Injectable()
export class CategoriasRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Inserta una categoría y le asigna el id generado.
   * @param categoria Entidad ya validada.
   * @param idUsuario Usuario que la registra (auditoría).
   * @param db Conexión o transacción a usar.
   * @returns La misma categoría, con id.
   * @throws {ReglaNegocioError} Si ya existe una categoría con ese nombre.
   */
  async crear(
    categoria: Categoria,
    idUsuario: number,
    db: Consultable = this.pool,
  ): Promise<Categoria> {
    try {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO categorias (nombre, descripcion, estado, id_usuario)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [categoria.nombre, categoria.descripcion, categoria.activo, idUsuario],
      );
      categoria.asignarId(rows[0].id);
      return categoria;
    } catch (error) {
      throw CategoriasRepository.traducirDuplicado(error, categoria.nombre);
    }
  }

  /**
   * @param id Identificador de la categoría.
   * @returns La categoría, o `null` si no existe.
   */
  async buscarPorId(
    id: number,
    db: Consultable = this.pool,
  ): Promise<Categoria | null> {
    const { rows } = await db.query<FilaCategoria>(
      `SELECT ${COLUMNAS} FROM categorias WHERE id = $1`,
      [id],
    );
    return rows[0] ? Categoria.desdeFila(rows[0]) : null;
  }

  /**
   * Busca por nombre sin distinguir mayúsculas (los nombres son únicos así).
   * @param nombre Nombre a buscar.
   * @returns La categoría, o `null`.
   */
  async buscarPorNombre(
    nombre: string,
    db: Consultable = this.pool,
  ): Promise<Categoria | null> {
    const { rows } = await db.query<FilaCategoria>(
      `SELECT ${COLUMNAS} FROM categorias WHERE lower(nombre) = lower($1)`,
      [nombre.trim()],
    );
    return rows[0] ? Categoria.desdeFila(rows[0]) : null;
  }

  /**
   * @param incluirInactivas Si es `true`, también devuelve las desactivadas.
   * @returns Categorías ordenadas por nombre.
   */
  async listar(
    incluirInactivas = false,
    db: Consultable = this.pool,
  ): Promise<Categoria[]> {
    const where = incluirInactivas ? '' : 'WHERE estado = true';
    const { rows } = await db.query<FilaCategoria>(
      `SELECT ${COLUMNAS} FROM categorias ${where} ORDER BY nombre, id`,
    );
    return rows.map((fila) => Categoria.desdeFila(fila));
  }

  /**
   * Guarda nombre, descripción y estado.
   * @throws {ReglaNegocioError} Si el nuevo nombre ya lo usa otra categoría.
   */
  async actualizar(
    categoria: Categoria,
    db: Consultable = this.pool,
  ): Promise<void> {
    try {
      await db.query(
        `UPDATE categorias SET nombre = $2, descripcion = $3, estado = $4 WHERE id = $1`,
        [
          categoria.id,
          categoria.nombre,
          categoria.descripcion,
          categoria.activo,
        ],
      );
    } catch (error) {
      throw CategoriasRepository.traducirDuplicado(error, categoria.nombre);
    }
  }

  /** Convierte la violación de UNIQUE de PostgreSQL en un error de negocio legible. */
  private static traducirDuplicado(error: unknown, nombre: string): unknown {
    if ((error as { code?: string }).code === CODIGO_VIOLACION_UNICA) {
      return new ReglaNegocioError(`Ya existe la categoría "${nombre}"`);
    }
    return error;
  }
}
