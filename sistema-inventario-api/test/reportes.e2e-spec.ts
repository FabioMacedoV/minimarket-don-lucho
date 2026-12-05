import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { PG_POOL } from '../src/database/database.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { conSesion, tokenDe } from './sesion.js';

describe('Reportes de ventas (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  let admin: string;
  let inventario: string;
  const como = (token: string) => conSesion(app.getHttpServer(), token);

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
    admin = await tokenDe(app, Rol.ADMINISTRADOR);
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

  const http = () => como(admin);
  const producto = async (cuerpo: object, stock: number) => {
    const res = await http().post('/api/productos').send(cuerpo).expect(201);
    await http()
      .post('/api/inventario/entradas')
      .send({ productoId: res.body.id, cantidad: stock })
      .expect(201);
    return res.body.id as number;
  };
  const vender = (items: { productoId: number; cantidad: number }[]) =>
    http().post('/api/ventas').send({ items }).expect(201);

  it('resume las ventas: por día, hoy, ticket, más vendidos y por categoría', async () => {
    const bebidas = await http()
      .post('/api/categorias')
      .send({ nombre: 'Bebidas' })
      .expect(201);
    const agua = await producto(
      { nombre: 'Agua', precio: 2, idCategoria: bebidas.body.id },
      50,
    );
    const pan = await producto({ nombre: 'Pan', precio: 0.5 }, 50);
    await vender([{ productoId: agua, cantidad: 3 }]); // 6.00
    await vender([
      { productoId: agua, cantidad: 1 },
      { productoId: pan, cantidad: 10 },
    ]); // 7.00
    // Una venta de hace 3 días (hora de Lima) que no cuenta como «hoy».
    await vender([{ productoId: pan, cantidad: 2 }]); // 1.00
    await pool.query(
      `UPDATE ventas SET fecha = now() - interval '3 days' WHERE id = 3`,
    );

    const res = await http().get('/api/reportes/ventas').expect(200);
    const r = res.body;
    expect(r.dias).toBe(14);
    expect(r.porDia).toHaveLength(14);
    expect(r.hoy).toEqual({ cantidadVentas: 2, total: '13.00' });
    expect(r.cantidadVentas).toBe(3);
    expect(r.totalVendido).toBe('14.00');
    expect(r.ticketPromedio).toBe('4.67');
    expect(
      r.productosMasVendidos.map((p: { nombre: string }) => p.nombre),
    ).toEqual(['Pan', 'Agua']);
    expect(r.productosMasVendidos[0]).toMatchObject({
      unidades: 12,
      total: '6.00',
    });
    expect(r.porCategoria).toEqual([
      { categoria: 'Bebidas', unidades: 4, total: '8.00' },
      { categoria: 'Sin categoría', unidades: 12, total: '6.00' },
    ]);
    expect(r.porDia.at(-4).cantidadVentas).toBe(1);
  });

  it('valida el período y solo lo ve el rol de ventas', async () => {
    await http().get('/api/reportes/ventas?dias=5').expect(400);
    await http().get('/api/reportes/ventas?dias=30').expect(200);
    await como(inventario).get('/api/reportes/ventas').expect(403);
  });

  it('sin ventas responde ceros sin fallar', async () => {
    const r = (await http().get('/api/reportes/ventas?dias=7').expect(200))
      .body;
    expect(r.porDia).toHaveLength(7);
    expect([r.totalVendido, r.ticketPromedio]).toEqual(['0.00', '0.00']);
    expect(r.productosMasVendidos).toEqual([]);
  });
});
