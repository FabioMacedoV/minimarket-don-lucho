import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';

/**
 * Punto de entrada: crea la aplicación Nest, aplica la configuración común
 * y escucha en el puerto `PORT` (3000 por defecto) en todas las interfaces.
 * Los hooks de apagado cierran el pool de PostgreSQL cuando la plataforma
 * (p. ej. Render) detiene el servicio.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}

await bootstrap();
