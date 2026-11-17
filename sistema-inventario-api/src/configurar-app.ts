import type { INestApplication } from '@nestjs/common';

/**
 * Configuración HTTP compartida por `main.ts` y las pruebas e2e.
 * - Prefijo global `/api` para todas las rutas.
 * - CORS restringido al origen del frontend (`FRONTEND_URL`).
 * @param app Aplicación Nest ya creada.
 */
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:4200',
  });
}
