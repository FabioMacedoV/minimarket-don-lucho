import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Rol } from '../usuarios/rol.js';
import { Usuario } from '../usuarios/usuario.js';
import type { UsuariosService } from '../usuarios/usuarios.service.js';
import { AccesoGuard } from './acceso.guard.js';
import { ES_PUBLICO, ROLES_PERMITIDOS } from './decoradores.js';

describe('AccesoGuard', () => {
  const jwt = new JwtService({
    secret: 'secreto-de-prueba-de-mas-de-32-caracteres',
  });
  let activos: Map<number, Usuario>;
  let guard: AccesoGuard;

  const usuario = (id: number, rol: Rol) =>
    new Usuario({
      id,
      nombreUsuario: `user${id}`,
      nombreCompleto: 'Prueba',
      rol,
      claveHash: 'x',
    });

  const contexto = (cabecera?: string) => {
    const solicitud: Record<string, unknown> = {
      headers: cabecera ? { authorization: cabecera } : {},
    };
    const ctx = {
      getHandler: () => 'handler',
      getClass: () => 'clase',
      switchToHttp: () => ({ getRequest: () => solicitud }),
    } as unknown as ExecutionContext;
    return { ctx, solicitud };
  };

  /** Metadatos de la ruta que se está probando. */
  const ruta = (metadatos: { publico?: boolean; roles?: Rol[] }) => {
    const reflector = {
      getAllAndOverride: (clave: string) =>
        clave === ES_PUBLICO ? metadatos.publico : metadatos.roles,
    } as unknown as Reflector;
    const falso = {
      buscarActivoPorId: async (id: number) => activos.get(id) ?? null,
    } as unknown as UsuariosService;
    guard = new AccesoGuard(reflector, jwt, falso);
  };

  const conToken = async (id: number) =>
    `Bearer ${await jwt.signAsync({ sub: id })}`;

  beforeEach(() => {
    activos = new Map();
  });

  it('deja pasar las rutas públicas sin token', async () => {
    ruta({ publico: true });
    await expect(guard.canActivate(contexto().ctx)).resolves.toBe(true);
  });

  it('rechaza sin token, con un esquema distinto de Bearer o con un token inválido', async () => {
    ruta({});
    for (const cabecera of [
      undefined,
      'Basic abc',
      'Bearer ',
      'Bearer basura',
    ]) {
      await expect(guard.canActivate(contexto(cabecera).ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    }
  });

  it('rechaza un token firmado con otro secreto', async () => {
    ruta({});
    const ajeno = new JwtService({
      secret: 'otro-secreto-distinto-de-mas-de-32-caracteres',
    });
    const token = await ajeno.signAsync({ sub: 1 });
    await expect(
      guard.canActivate(contexto(`Bearer ${token}`).ctx),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza un token vencido', async () => {
    ruta({});
    activos.set(1, usuario(1, Rol.VENTAS));
    const vencido = await jwt.signAsync({ sub: 1 }, { expiresIn: '-1s' });
    await expect(
      guard.canActivate(contexto(`Bearer ${vencido}`).ctx),
    ).rejects.toThrow(/expiró/);
  });

  it('rechaza un token válido si la cuenta ya no existe o fue desactivada', async () => {
    ruta({});
    await expect(
      guard.canActivate(contexto(await conToken(7)).ctx),
    ).rejects.toThrow(/desactivada/);
  });

  it('sin roles exigidos, basta con tener sesión y deja al usuario en la solicitud', async () => {
    ruta({});
    const ventas = usuario(1, Rol.VENTAS);
    activos.set(1, ventas);
    const { ctx, solicitud } = contexto(await conToken(1));
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(solicitud.usuario).toBe(ventas);
  });

  it('con roles exigidos, deja pasar al rol correcto y rechaza a los demás', async () => {
    ruta({ roles: [Rol.INVENTARIO] });
    activos.set(1, usuario(1, Rol.INVENTARIO));
    activos.set(2, usuario(2, Rol.VENTAS));

    await expect(
      guard.canActivate(contexto(await conToken(1)).ctx),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contexto(await conToken(2)).ctx),
    ).rejects.toThrow(ForbiddenException);
  });

  it('el administrador pasa en rutas de cualquier rol', async () => {
    ruta({ roles: [Rol.VENTAS] });
    activos.set(1, usuario(1, Rol.ADMINISTRADOR));
    await expect(
      guard.canActivate(contexto(await conToken(1)).ctx),
    ).resolves.toBe(true);
    expect(ROLES_PERMITIDOS).toBeTruthy();
  });
});
