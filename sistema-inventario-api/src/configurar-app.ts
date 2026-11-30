import type { INestApplication } from '@nestjs/common';
import type { Express } from 'express';
import helmet from 'helmet';
import { registrarPeticiones } from './common/registro-peticiones.middleware.js';

/** Origen del frontend en desarrollo, si `FRONTEND_URL` no está definido. */
const ORIGEN_LOCAL = 'http://localhost:4200';

/**
 * Lee los orígenes permitidos para CORS desde `FRONTEND_URL`.
 * Admite varios separados por comas (p. ej. el sitio de Render y localhost).
 * @param valor Contenido de la variable de entorno.
 * @returns Lista de orígenes exactos (sin barra final).
 */
export function origenesPermitidos(valor = process.env.FRONTEND_URL): string[] {
  const lista = (valor ?? ORIGEN_LOCAL)
    .split(',')
    .map((origen) => origen.trim().replace(/\/+$/, ''))
    .filter((origen) => origen.length > 0);
  return lista.length > 0 ? lista : [ORIGEN_LOCAL];
}

/**
 * Configuración HTTP compartida por `main.ts` y las pruebas e2e.
 * - Prefijo global `/api` para todas las rutas.
 * - CORS restringido a los orígenes del frontend (`FRONTEND_URL`).
 * - Cabeceras de seguridad con helmet (nosniff, frameguard, HSTS, CSP restrictiva, etc.)
 *   y sin `X-Powered-By` (no se anuncia la tecnología del servidor).
 * - Registro de cada petición en el log del servidor (método, ruta, estado y tiempo).
 * @param app Aplicación Nest ya creada.
 */
export function configurarApp(app: INestApplication): void {
  (app.getHttpAdapter().getInstance() as Express).disable('x-powered-by');
  // La API solo devuelve JSON: la CSP más estricta posible no rompe nada.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(registrarPeticiones);
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: origenesPermitidos(),
    methods: ['GET', 'POST', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
}
