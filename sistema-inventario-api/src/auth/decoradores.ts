import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Rol } from '../usuarios/rol.js';
import type { Usuario } from '../usuarios/usuario.js';

export const ES_PUBLICO = 'esPublico';
export const ROLES_PERMITIDOS = 'rolesPermitidos';

export interface SolicitudAutenticada extends Request {
  usuario: Usuario;
}

/** La ruta no exige sesión (por ejemplo, el inicio de sesión). */
export const Publico = () => SetMetadata(ES_PUBLICO, true);

/** Solo estos roles (y el administrador) pueden usar la ruta. Sin esto, basta con tener sesión. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_PERMITIDOS, roles);

export const UsuarioActual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Usuario =>
    contexto.switchToHttp().getRequest<SolicitudAutenticada>().usuario,
);
