import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import request from 'supertest';
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { PG_POOL } from '../src/database/database.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { CLAVE_E2E, conSesion, tokenDe } from './sesion.js';

describe('Autenticación y permisos (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  let admin: string;
  let ventas: string;
  let inventario: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configurarApp(app);
    await app.init();
    pool = app.get(PG_POOL);

    const { rows } = await pool.query('SELECT current_database() AS db');
    if (rows[0].db !== 'bodega_test') {
      throw new Error(`Los e2e deben usar bodega_test, no ${rows[0].db}`);
    }
    admin = await tokenDe(app, Rol.ADMINISTRADOR);
    ventas = await tokenDe(app, Rol.VENTAS);
    inventario = await tokenDe(app, Rol.INVENTARIO);
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE movimientos_inventario, detalles_ventas, ventas, productos, categorias RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  const servidor = () => app.getHttpServer();
  const como = (token: string) => conSesion(servidor(), token);
  const iniciarSesion = (usuario: string, clave: string) =>
    request(servidor()).post('/api/auth/login').send({ usuario, clave });

  describe('inicio de sesión', () => {
    it('con credenciales correctas entrega token y usuario, sin contraseña ni hash', async () => {
      const res = await iniciarSesion('ventas-e2e', CLAVE_E2E).expect(200);

      expect(res.body.usuario).toMatchObject({
        nombreUsuario: 'ventas-e2e',
        rol: 'VENTAS',
        activo: true,
      });
      expect(JSON.stringify(res.body)).not.toMatch(/clave|hash|scrypt/i);

      const carga = JSON.parse(
        Buffer.from(res.body.token.split('.')[1], 'base64url').toString(),
      );
      expect(carga.exp).toBeGreaterThan(carga.iat); // la sesión caduca
    });

    it('rechaza una contraseña incorrecta y un usuario inexistente con el mismo mensaje', async () => {
      const mala = await iniciarSesion('ventas-e2e', 'incorrecta1').expect(401);
      const fantasma = await iniciarSesion('nadie', CLAVE_E2E).expect(401);
      expect(mala.body.message).toBe('Usuario o contraseña incorrectos');
      expect(fantasma.body.message).toBe(mala.body.message);
    });

    it('valida el cuerpo de la petición', async () => {
      await request(servidor()).post('/api/auth/login').send({}).expect(400);
    });

    it('bloquea tras demasiados intentos fallidos', async () => {
      await tokenDe(app, Rol.VENTAS, 'bloqueado-e2e');
      for (let i = 0; i < 5; i++) {
        await iniciarSesion('bloqueado-e2e', 'incorrecta1').expect(401);
      }
      await iniciarSesion('bloqueado-e2e', CLAVE_E2E).expect(429);
    });

    it('GET /auth/yo devuelve a quien tiene la sesión', async () => {
      const res = await como(inventario).get('/api/auth/yo').expect(200);
      expect(res.body.nombreUsuario).toBe('inventario-e2e');
      expect(res.body.rol).toBe('INVENTARIO');
    });
  });

  describe('rutas protegidas', () => {
    it.each([
      ['GET', '/api/productos'],
      ['GET', '/api/ventas'],
      ['GET', '/api/inventario/movimientos'],
      ['GET', '/api/usuarios'],
      ['GET', '/api/auth/yo'],
    ])('%s %s sin sesión da 401', async (_metodo, ruta) => {
      await request(servidor()).get(ruta).expect(401);
    });

    it('un token falso o mal formado da 401', async () => {
      await request(servidor())
        .get('/api/productos')
        .set('Authorization', 'Bearer token-inventado')
        .expect(401);
      await request(servidor())
        .get('/api/productos')
        .set('Authorization', 'Token abc')
        .expect(401);
    });
  });

  describe('permisos por rol', () => {
    const producto = { codigo: 'AGUA', nombre: 'Agua', precio: 2 };
    const venta = { items: [{ productoId: 1, cantidad: 1 }] };

    it('VENTAS: ve el catálogo y vende, pero no modifica productos, inventario ni usuarios', async () => {
      const c = como(ventas);
      await c.get('/api/productos').expect(200);
      await c.get('/api/productos/stock-bajo').expect(200);
      await c.get('/api/ventas').expect(200);

      await c.post('/api/productos').send(producto).expect(403);
      await c.patch('/api/productos/1').send({ nombre: 'X' }).expect(403);
      await c.patch('/api/productos/1/desactivar').expect(403);
      await c
        .post('/api/inventario/entradas')
        .send({ productoId: 1, cantidad: 1 })
        .expect(403);
      await c.get('/api/inventario/movimientos').expect(403);
      await c.get('/api/usuarios').expect(403);
    });

    it('INVENTARIO: gestiona productos y entradas, pero no ve ni registra ventas ni usuarios', async () => {
      const c = como(inventario);
      await c.post('/api/productos').send(producto).expect(201);
      await c
        .post('/api/inventario/entradas')
        .send({ productoId: 1, cantidad: 5 })
        .expect(201);
      await c.get('/api/inventario/movimientos').expect(200);
      await c.get('/api/productos').expect(200);

      await c.get('/api/ventas').expect(403);
      await c.post('/api/ventas').send(venta).expect(403);
      await c.get('/api/usuarios').expect(403);
    });

    it('ADMINISTRADOR: puede todo', async () => {
      const c = como(admin);
      await c.post('/api/productos').send(producto).expect(201);
      await c
        .post('/api/inventario/entradas')
        .send({ productoId: 1, cantidad: 5 })
        .expect(201);
      await c.post('/api/ventas').send(venta).expect(201);
      await c.get('/api/ventas').expect(200);
      await c.get('/api/inventario/movimientos').expect(200);
      await c.get('/api/usuarios').expect(200);
    });

    it('flujo real entre roles: inventario carga el stock y ventas lo vende', async () => {
      await como(inventario).post('/api/productos').send(producto).expect(201);
      await como(inventario)
        .post('/api/inventario/entradas')
        .send({ productoId: 1, cantidad: 10 })
        .expect(201);

      const res = await como(ventas)
        .post('/api/ventas')
        .send({ items: [{ productoId: 1, cantidad: 3 }] })
        .expect(201);
      expect(res.body.total).toBe('6.00');

      const stock = await como(ventas).get('/api/productos/1').expect(200);
      expect(stock.body.stock).toBe(7);
    });
  });

  describe('gestión de usuarios (administrador)', () => {
    const nuevo = {
      nombreUsuario: 'cajera1',
      nombreCompleto: 'Rosa Díaz',
      rol: 'VENTAS',
      clave: 'clave-segura-1',
    };

    beforeEach(async () => {
      await pool.query(
        "DELETE FROM usuarios WHERE nombre_usuario IN ('cajera1', 'cajera2')",
      );
    });

    it('crea un usuario sin exponer su contraseña, y ese usuario puede entrar', async () => {
      const res = await como(admin)
        .post('/api/usuarios')
        .send(nuevo)
        .expect(201);
      expect(res.body).toMatchObject({
        nombreUsuario: 'cajera1',
        rol: 'VENTAS',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/clave|hash|scrypt/i);

      const { rows } = await pool.query(
        "SELECT clave_hash FROM usuarios WHERE nombre_usuario = 'cajera1'",
      );
      expect(rows[0].clave_hash).not.toContain('clave-segura-1');

      await iniciarSesion('cajera1', 'clave-segura-1').expect(200);
    });

    it('valida los datos: usuario repetido, rol inexistente y contraseña corta', async () => {
      await como(admin).post('/api/usuarios').send(nuevo).expect(201);
      await como(admin).post('/api/usuarios').send(nuevo).expect(422);
      await como(admin)
        .post('/api/usuarios')
        .send({ ...nuevo, nombreUsuario: 'cajera2', rol: 'GERENTE' })
        .expect(400);
      await como(admin)
        .post('/api/usuarios')
        .send({ ...nuevo, nombreUsuario: 'cajera2', clave: 'corta' })
        .expect(400);
      await como(admin)
        .post('/api/usuarios')
        .send({ ...nuevo, nombreUsuario: 'no valido!' })
        .expect(422);
    });

    it('lista usuarios sin datos secretos', async () => {
      const res = await como(admin).get('/api/usuarios').expect(200);
      expect(res.body.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(res.body)).not.toMatch(/clave|hash|scrypt/i);
    });

    it('al desactivar una cuenta, su sesión abierta y su inicio de sesión dejan de funcionar', async () => {
      const creado = await como(admin)
        .post('/api/usuarios')
        .send(nuevo)
        .expect(201);
      const sesion = await iniciarSesion('cajera1', 'clave-segura-1').expect(
        200,
      );
      const token = sesion.body.token as string;
      await como(token).get('/api/productos').expect(200);

      await como(admin)
        .patch(`/api/usuarios/${creado.body.id}/desactivar`)
        .expect(200);

      await como(token).get('/api/productos').expect(401);
      await iniciarSesion('cajera1', 'clave-segura-1').expect(401);

      await como(admin)
        .patch(`/api/usuarios/${creado.body.id}/activar`)
        .expect(200);
      await iniciarSesion('cajera1', 'clave-segura-1').expect(200);
    });

    it('un administrador no puede desactivar su propia cuenta', async () => {
      const yo = await como(admin).get('/api/auth/yo').expect(200);
      const res = await como(admin)
        .patch(`/api/usuarios/${yo.body.id}/desactivar`)
        .expect(422);
      expect(res.body.message).toMatch(/propia cuenta/);
    });

    it('restablecer la contraseña invalida la anterior', async () => {
      const creado = await como(admin)
        .post('/api/usuarios')
        .send(nuevo)
        .expect(201);
      await como(admin)
        .patch(`/api/usuarios/${creado.body.id}/clave`)
        .send({ clave: 'otra-clave-nueva' })
        .expect(200);

      await iniciarSesion('cajera1', 'clave-segura-1').expect(401);
      await iniciarSesion('cajera1', 'otra-clave-nueva').expect(200);
    });

    it('responde 404 al operar sobre un usuario inexistente', async () => {
      await como(admin).patch('/api/usuarios/99999/activar').expect(404);
    });

    it('un usuario de ventas o inventario no puede gestionar cuentas', async () => {
      await como(ventas).post('/api/usuarios').send(nuevo).expect(403);
      await como(inventario)
        .patch('/api/usuarios/1/clave')
        .send({ clave: 'xxxxxxxx' })
        .expect(403);
    });
  });
});
