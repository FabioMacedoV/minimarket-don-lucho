import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';

/** Cabeceras y políticas HTTP de seguridad (sección 4 de la guía de codificación). */
describe('Seguridad HTTP (e2e)', () => {
  let app: INestApplication;
  const origenAnterior = process.env.FRONTEND_URL;

  beforeAll(async () => {
    process.env.FRONTEND_URL =
      'https://minimarket.example.com, http://localhost:4200';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    process.env.FRONTEND_URL = origenAnterior;
    await app?.close();
  });

  const servidor = () => request(app.getHttpServer());

  it('no anuncia la tecnología del servidor (sin X-Powered-By)', async () => {
    const res = await servidor().get('/api/productos');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('envía las cabeceras de seguridad de helmet', async () => {
    const res = await servidor().get('/api/productos');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(res.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  });

  it('CORS solo autoriza los orígenes configurados en FRONTEND_URL', async () => {
    const permitido = await servidor()
      .options('/api/productos')
      .set('Origin', 'https://minimarket.example.com')
      .set('Access-Control-Request-Method', 'GET');
    expect(permitido.headers['access-control-allow-origin']).toBe(
      'https://minimarket.example.com',
    );

    const ajeno = await servidor()
      .options('/api/productos')
      .set('Origin', 'https://sitio-malicioso.example')
      .set('Access-Control-Request-Method', 'GET');
    expect(ajeno.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sin token responde 401 sin detalles internos', async () => {
    const res = await servidor().get('/api/ventas').expect(401);
    expect(res.body).toEqual({
      statusCode: 401,
      message: 'Inicia sesión para continuar',
      error: 'Unauthorized',
    });
  });

  it('los errores de validación no exponen detalles internos', async () => {
    const res = await servidor()
      .post('/api/auth/login')
      .send({ usuario: 'x'.repeat(31), clave: 'y' })
      .expect(400);
    // Validación: lista de mensajes en español, nunca un stack trace.
    expect(JSON.stringify(res.body)).not.toMatch(
      /at \w+ \(|node_modules|pg|SQL/i,
    );
  });
});
