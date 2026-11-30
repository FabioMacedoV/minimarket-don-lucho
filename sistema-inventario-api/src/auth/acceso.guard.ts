import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Rol } from '../usuarios/rol.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import {
  ES_PUBLICO,
  ROLES_PERMITIDOS,
  type SolicitudAutenticada,
} from './decoradores.js';

export interface CargaDelToken {
  sub: number;
}

/** Guard global: exige sesión válida y, si la ruta lo pide, el rol adecuado. */
@Injectable()
export class AccesoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly usuarios: UsuariosService,
  ) {}

  /**
   * @param contexto Petición en curso.
   * @returns `true` si puede continuar.
   * @throws {UnauthorizedException} Sin token, token vencido o cuenta desactivada.
   * @throws {ForbiddenException} Si su rol no está entre los permitidos por `@Roles`.
   */
  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const destinos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, destinos)) {
      return true;
    }

    const solicitud = contexto
      .switchToHttp()
      .getRequest<SolicitudAutenticada>();
    const token = this.extraerToken(solicitud.headers.authorization);
    if (!token) {
      throw new UnauthorizedException('Inicia sesión para continuar');
    }

    let carga: CargaDelToken;
    try {
      carga = await this.jwt.verifyAsync<CargaDelToken>(token);
    } catch {
      throw new UnauthorizedException('La sesión expiró o no es válida');
    }

    const usuario = await this.usuarios.buscarActivoPorId(carga.sub);
    if (!usuario) {
      throw new UnauthorizedException('La cuenta no existe o está desactivada');
    }

    const roles =
      this.reflector.getAllAndOverride<Rol[]>(ROLES_PERMITIDOS, destinos) ?? [];
    if (roles.length > 0 && !usuario.puedeAccederA(roles)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }

    solicitud.usuario = usuario;
    return true;
  }

  private extraerToken(cabecera: string | undefined): string | null {
    const [tipo, token] = cabecera?.split(' ') ?? [];
    return tipo === 'Bearer' && token ? token : null;
  }
}
