import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import request from 'supertest';
import { PG_POOL } from '../src/database/database.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { UsuariosService } from '../src/usuarios/usuarios.service.js';

export const CLAVE_E2E = 'clave-e2e-segura';

/** Crea (o recrea) un usuario de prueba con ese rol e inicia sesión; devuelve su token. */
export async function tokenDe(
  app: INestApplication,
  rol: Rol,
  nombreUsuario = `${rol.toLowerCase()}-e2e`,
): Promise<string> {
  await app
    .get<Pool>(PG_POOL)
    .query('DELETE FROM usuario WHERE nombre_usuario = $1', [nombreUsuario]);
  await app.get(UsuariosService).crear({
    nombreUsuario,
    nombreCompleto: `Prueba ${rol}`,
    rol,
    clave: CLAVE_E2E,
  });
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
