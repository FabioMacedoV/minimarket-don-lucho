import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Rol } from '../src/usuarios/rol.js';
import { UsuariosService } from '../src/usuarios/usuarios.service.js';

export const CLAVE_E2E = 'clave-e2e-segura';

/**
 * Asegura un usuario de prueba activo con ese rol y la clave conocida, inicia sesión y
 * devuelve su token. Si ya existe se reutiliza: los usuarios no se borran porque las
 * ventas y movimientos guardan quién los registró (id_usuario).
 */
export async function tokenDe(
  app: INestApplication,
  rol: Rol,
  nombreUsuario = `${rol.toLowerCase()}-e2e`,
): Promise<string> {
  const usuarios = app.get(UsuariosService);
  const existente = await usuarios.buscarPorNombreUsuario(nombreUsuario);
  if (existente) {
    await usuarios.activar(existente.id!);
    await usuarios.restablecerClave(existente.id!, CLAVE_E2E);
  } else {
    await usuarios.crear({
      nombreUsuario,
      nombreCompleto: `Prueba ${rol}`,
      rol,
      clave: CLAVE_E2E,
    });
  }
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ usuario: nombreUsuario, clave: CLAVE_E2E })
    .expect(200);
  return res.body.token as string;
}

type Prueba = ReturnType<ReturnType<typeof request>['get']>;

/** Como `request(servidor)`, pero cada petición lleva el token de la sesión. */
export function conSesion(
  servidor: Parameters<typeof request>[0],
  token: string,
) {
  const agente = request(servidor);
  const firmar = (prueba: Prueba): Prueba =>
    prueba.set('Authorization', `Bearer ${token}`);
  return {
    get: (url: string) => firmar(agente.get(url)),
    post: (url: string) => firmar(agente.post(url)),
    patch: (url: string) => firmar(agente.patch(url)),
    delete: (url: string) => firmar(agente.delete(url)),
  };
}
