import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/decoradores.js';
import { CambiarClaveDto } from './dto/cambiar-clave.dto.js';
import { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import { Rol } from './rol.js';
import type { Usuario } from './usuario.js';
import { UsuariosService } from './usuarios.service.js';

/** Gestión de cuentas (`/api/usuarios`), solo para el administrador. */
@Controller('usuarios')
@Roles(Rol.ADMINISTRADOR)
export class UsuariosController {
  constructor(private readonly servicio: UsuariosService) {}

  @Post()
  crear(
    @Body() dto: CrearUsuarioDto,
    @UsuarioActual() actor: Usuario,
  ): Promise<Usuario> {
    return this.servicio.crear(dto, actor.id!);
  }

  @Get()
  listar(): Promise<Usuario[]> {
    return this.servicio.listar();
  }

  @Patch(':id/desactivar')
  desactivar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: Usuario,
  ): Promise<Usuario> {
    return this.servicio.desactivar(id, actor.id!);
  }

  @Patch(':id/activar')
  activar(@Param('id', ParseIntPipe) id: number): Promise<Usuario> {
    return this.servicio.activar(id);
  }

  @Patch(':id/clave')
  restablecerClave(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarClaveDto,
  ): Promise<Usuario> {
    return this.servicio.restablecerClave(id, dto.clave);
  }
}
