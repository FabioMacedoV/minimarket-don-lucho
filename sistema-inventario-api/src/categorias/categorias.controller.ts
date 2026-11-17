import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/decoradores.js';
import { Rol } from '../usuarios/rol.js';
import type { Usuario } from '../usuarios/usuario.js';
import type { Categoria } from './categoria.js';
import { CategoriasService } from './categorias.service.js';
import { ActualizarCategoriaDto } from './dto/actualizar-categoria.dto.js';
import { CrearCategoriaDto } from './dto/crear-categoria.dto.js';

/**
 * Capa HTTP de categorías: solo recibe, valida (DTO) y delega en el servicio.
 * Consultar: cualquier sesión. Modificar: rol INVENTARIO (y el administrador).
 */
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly servicio: CategoriasService) {}

  @Post()
  @Roles(Rol.INVENTARIO)
  crear(
    @Body() dto: CrearCategoriaDto,
    @UsuarioActual() usuario: Usuario,
  ): Promise<Categoria> {
    return this.servicio.crear(dto, usuario.id!);
  }

  @Get()
  listar(
    @Query('incluirInactivas') incluirInactivas?: string,
  ): Promise<Categoria[]> {
    return this.servicio.listar(incluirInactivas === 'true');
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<Categoria> {
    return this.servicio.obtener(id);
  }

  @Patch(':id')
  @Roles(Rol.INVENTARIO)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarCategoriaDto,
  ): Promise<Categoria> {
    return this.servicio.actualizar(id, dto);
  }

  @Patch(':id/desactivar')
  @Roles(Rol.INVENTARIO)
  desactivar(@Param('id', ParseIntPipe) id: number): Promise<Categoria> {
    return this.servicio.desactivar(id);
  }

  @Patch(':id/activar')
  @Roles(Rol.INVENTARIO)
  activar(@Param('id', ParseIntPipe) id: number): Promise<Categoria> {
    return this.servicio.activar(id);
  }
}
