import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  afterEach,
  vi,
} from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { conSesion, tokenDe } from './sesion.js';
import { configurarApp } from '../src/configurar-app.js';
import { PG_POOL } from '../src/database/database.module.js';
import { InventarioRepository } from '../src/inventario/inventario.repository.js';

describe('Inventario (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  let token: string;
  const http = () => conSesion(app.getHttpServer(), token);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configurarApp(app);
    await app.init();
    pool = app.get(PG_POOL);

    // Seguridad: este archivo borra datos, así que solo corre contra la base de pruebas.
    const { rows } = await pool.query('SELECT current_database() AS db');
    if (rows[0].db !== 'bodega_test') {
      throw new Error(`Los e2e deben usar bodega_test, no ${rows[0].db}`);
    }
    token = await tokenDe(app, Rol.ADMINISTRADOR);
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE movimientos_inventario, detalles_ventas, ventas, productos, categorias RESTART IDENTITY CASCADE',
    );
    await http()
      .post('/api/productos')
      .send({
        codigo: 'AGUA',
        nombre: 'Agua 500 ml',
        precio: 2,
        stockMinimo: 5,
      })
      .expect(201);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  const entrada = (cuerpo: object) =>
    http().post('/api/inventario/entradas').send(cuerpo);
  const stockEnBd = async (id = 1) =>
    (await pool.query('SELECT stock FROM productos WHERE id = $1', [id]))
      .rows[0].stock as number;
  const contarMovimientos = async () =>
    (await pool.query('SELECT count(*)::int AS n FROM movimientos_inventario'))
      .rows[0].n as number;

  describe('POST /api/inventario/entradas', () => {
    it('suma el stock, registra una ENTRADA y devuelve ambos', async () => {
      const res = await entrada({ productoId: 1, cantidad: 12 }).expect(201);
      expect(res.body.producto).toMatchObject({
        id: 1,
        stock: 12,
        stockBajo: false,
      });
      expect(res.body.movimiento).toMatchObject({
        id: 1,
        productoId: 1,
        tipo: 'ENTRADA',
        cantidad: 12,
        ventaId: null,
      });
      expect(res.body.movimiento.fecha).toBeTruthy();
      expect(await stockEnBd()).toBe(12);
      expect(await contarMovimientos()).toBe(1);
    });

    it('las entradas se acumulan (apertura de 10 y luego una entrada de 12 = 22)', async () => {
      await entrada({ productoId: 1, cantidad: 10 }).expect(201);
      await entrada({ productoId: 1, cantidad: 12 }).expect(201);
      expect(await stockEnBd()).toBe(22);
      expect(await contarMovimientos()).toBe(2);
    });

    it.each([0, -3, 2.5, '5', null])(
      'rechaza la cantidad %j con 400 sin tocar nada',
      async (cantidad) => {
        await entrada({ productoId: 1, cantidad }).expect(400);
        expect(await stockEnBd()).toBe(0);
        expect(await contarMovimientos()).toBe(0);
      },
    );

    it('rechaza un producto inválido (400) o inexistente (404)', async () => {
      await entrada({ cantidad: 1 }).expect(400);
      await entrada({ productoId: 'x', cantidad: 1 }).expect(400);
      const res = await entrada({ productoId: 99, cantidad: 1 }).expect(404);
      expect(res.body.message).toMatch(/No existe el producto/);
      expect(await contarMovimientos()).toBe(0);
    });

    it('rechaza entradas a un producto desactivado con 422', async () => {
      await http().patch('/api/productos/1/desactivar').expect(200);
      const res = await entrada({ productoId: 1, cantidad: 4 }).expect(422);
      expect(res.body.message).toMatch(/desactivado/);
      expect(await stockEnBd()).toBe(0);
      expect(await contarMovimientos()).toBe(0);
    });

    it('si falla el guardado del movimiento, no queda cambio de stock (rollback)', async () => {
      vi.spyOn(
        app.get(InventarioRepository),
        'registrar',
      ).mockRejectedValueOnce(new Error('fallo simulado'));
      const res = await entrada({ productoId: 1, cantidad: 8 }).expect(500);
      expect(res.body.message).toBe('Error interno del servidor');
      expect(await stockEnBd()).toBe(0);
      expect(await contarMovimientos()).toBe(0);

      // El sistema sigue funcionando después del fallo.
      await entrada({ productoId: 1, cantidad: 8 }).expect(201);
      expect(await stockEnBd()).toBe(8);
    });

    it('20 entradas simultáneas del mismo producto no pierden ninguna', async () => {
      const respuestas = await Promise.all(
        Array.from({ length: 20 }, () =>
          entrada({ productoId: 1, cantidad: 1 }),
        ),
      );
      expect(respuestas.every((r) => r.status === 201)).toBe(true);
      expect(await stockEnBd()).toBe(20);
      expect(await contarMovimientos()).toBe(20);
    });

    it('el stock siempre coincide con la suma de los movimientos', async () => {
      for (const cantidad of [10, 3, 7, 1]) {
        await entrada({ productoId: 1, cantidad }).expect(201);
      }
      const { rows } = await pool.query(
        `SELECT p.stock,
                COALESCE(SUM(CASE m.tipo WHEN 'ENTRADA' THEN m.cantidad ELSE -m.cantidad END), 0)::int AS calculado
         FROM productos p LEFT JOIN movimientos_inventario m ON m.id_producto = p.id
         WHERE p.id = 1 GROUP BY p.stock`,
      );
      expect(rows[0].stock).toBe(21);
      expect(rows[0].calculado).toBe(21);
    });

    it('un producto que sube del mínimo deja de aparecer en stock bajo', async () => {
      const antes = await http().get('/api/productos/stock-bajo').expect(200);
      expect(antes.body).toHaveLength(1);
      await entrada({ productoId: 1, cantidad: 6 }).expect(201);
      const despues = await http().get('/api/productos/stock-bajo').expect(200);
      expect(despues.body).toHaveLength(0);
    });
  });

  describe('GET /api/inventario/movimientos', () => {
    const listar = (query = '') =>
      http().get(`/api/inventario/movimientos${query}`);

    beforeEach(async () => {
      await http()
        .post('/api/productos')
        .send({ codigo: 'ARR', nombre: 'Arroz', precio: 4 })
        .expect(201);
      await entrada({ productoId: 1, cantidad: 10 }).expect(201);
      await entrada({ productoId: 2, cantidad: 5 }).expect(201);
      await entrada({ productoId: 1, cantidad: 3 }).expect(201);
    });

    it('lista del más reciente al más antiguo, con código y nombre del producto', async () => {
      const res = await listar().expect(200);
      expect(res.body.map((m: { cantidad: number }) => m.cantidad)).toEqual([
        3, 5, 10,
      ]);
      expect(res.body[0]).toMatchObject({
        productoCodigo: 'AGUA',
        productoNombre: 'Agua 500 ml',
        tipo: 'ENTRADA',
      });
    });

    it('filtra por producto y por tipo', async () => {
      const arroz = await listar('?productoId=2').expect(200);
      expect(arroz.body).toHaveLength(1);
      expect(arroz.body[0].productoCodigo).toBe('ARR');
      const salidas = await listar('?tipo=SALIDA').expect(200);
      expect(salidas.body).toHaveLength(0);
    });

    it('filtra por fecha del negocio (zona America/Lima), inclusive', async () => {
      const { rows } = await pool.query(
        "SELECT (now() AT TIME ZONE 'America/Lima')::date::text AS hoy",
      );
      const hoy: string = rows[0].hoy;
      expect(
        (await listar(`?desde=${hoy}&hasta=${hoy}`).expect(200)).body,
      ).toHaveLength(3);
      expect((await listar('?hasta=2000-01-01').expect(200)).body).toHaveLength(
        0,
      );
      expect((await listar('?desde=2999-01-01').expect(200)).body).toHaveLength(
        0,
      );
    });

    it('un movimiento cerca de la medianoche cae en el día local correcto', async () => {
      // Fechas fijas para que la prueba no dependa del día en que se ejecuta.
      // 2026-10-28 03:30 UTC = 2026-10-27 22:30 en Lima.
      await pool.query(
        `UPDATE movimientos_inventario
         SET fecha = CASE id WHEN 1 THEN '2026-10-28T03:30:00Z'::timestamptz
                             ELSE '2026-10-20T12:00:00Z'::timestamptz END`,
      );
      expect(
        (await listar('?desde=2026-10-27&hasta=2026-10-27').expect(200)).body,
      ).toHaveLength(1);
      expect(
        (await listar('?desde=2026-10-28&hasta=2026-10-28').expect(200)).body,
      ).toHaveLength(0);
    });

    it('respeta el límite', async () => {
      expect((await listar('?limite=2').expect(200)).body).toHaveLength(2);
    });

    it('rechaza filtros inválidos con 400 y rangos invertidos con 422', async () => {
      await listar('?tipo=AJUSTE').expect(400);
      await listar('?desde=28-10-2026').expect(400);
      await listar('?desde=2026-02-31').expect(400);
      await listar('?productoId=abc').expect(400);
      await listar('?limite=0').expect(400);
      await listar('?limite=501').expect(400);
      const res = await listar('?desde=2026-10-28&hasta=2026-10-01').expect(
        422,
      );
      expect(res.body.message).toMatch(/no puede ser posterior/);
    });
  });
});
