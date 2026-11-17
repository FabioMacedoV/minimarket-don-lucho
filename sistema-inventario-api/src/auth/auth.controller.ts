import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import type { Usuario } from '../usuarios/usuario.js';
import { AuthService, type SesionIniciada } from './auth.service.js';
import { Publico, UsuarioActual } from './decoradores.js';
import { LoginDto } from './dto/login.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly servicio: AuthService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  iniciarSesion(@Body() dto: LoginDto): Promise<SesionIniciada> {
    return this.servicio.iniciarSesion(dto.usuario, dto.clave);
  }

  /** Datos de quien tiene la sesión abierta (sirve para restaurarla al recargar). */
  @Get('yo')
  yo(@UsuarioActual() usuario: Usuario): Usuario {
    return usuario;
  }
}
