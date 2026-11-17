// Crea el primer administrador (o uno nuevo) sin pasar por la API.
// Uso: npm run crear-admin -- <usuario> "<nombre completo>" <contraseña>
import { NestFactory } from '@nestjs/core';
import type { Pool } from 'pg';
import { AppModule } from '../app.module.js';
import { PG_POOL } from '../database/database.module.js';
import { Rol } from '../usuarios/rol.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';

const [nombreUsuario, nombreCompleto, clave] = process.argv.slice(2);

if (!nombreUsuario || !nombreCompleto || !clave) {
  console.error(
    'Uso: npm run crear-admin -- <usuario> "<nombre completo>" <contraseña>',
  );
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
try {
  const usuario = await app.get(UsuariosService).crear({
    nombreUsuario,
    nombreCompleto,
    rol: Rol.ADMINISTRADOR,
    clave,
  });
  console.log(`Administrador "${usuario.nombreUsuario}" creado.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await app.get<Pool>(PG_POOL).end();
  await app.close();
}
