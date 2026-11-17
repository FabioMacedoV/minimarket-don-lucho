import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { PG_POOL } from '../src/database/database.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { conSesion, tokenDe } from './sesion.js';

describe('Categorías (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  let admin: string;
  let ventas: string;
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
    ventas = await tokenDe(app, Rol.VENTAS);
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE movimientos_inventario, detalles_ventas, ventas, productos, categorias RESTART IDENTITY CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  const crearCategoria = (cuerpo: object) =>
    como(admin).post('/api/categorias').send(cuerpo);

  it('crea, lista y guarda quién la registró', async () => {
    const res = await crearCategoria({
      nombre: ' Bebidas ',
      descripcion: 'Aguas y gaseosas',
    }).expect(201);
    expect(res.body).toEqual({
      id: 1,
      nombre: 'Bebidas',
      descripcion: 'Aguas y gaseosas',
      activo: true,
    });

    const lista = await como(ventas).get('/api/categorias').expect(200);
    expect(lista.body.map((c: { nombre: string }) => c.nombre)).toEqual([
      'Bebidas',
    ]);

    const { rows } = await pool.query(
      `SELECT u.nombre_usuario FROM categorias c JOIN usuarios u ON u.id = c.id_usuario`,
    );
    expect(rows[0].nombre_usuario).toBe('administrador-e2e');
  });

  it('rechaza nombres repetidos (sin importar mayúsculas) y datos inválidos', async () => {
    await crearCategoria({ nombre: 'Bebidas' }).expect(201);
    await crearCategoria({ nombre: 'BEBIDAS' }).expect(422);
    await crearCategoria({ nombre: '' }).expect(400);
    await crearCategoria({ nombre: 'x'.repeat(61) }).expect(400);
  });

  it('el rol VENTAS puede consultar pero no modificar', async () => {
    await como(ventas)
      .post('/api/categorias')
      .send({ nombre: 'Nueva' })
      .expect(403);
    await crearCategoria({ nombre: 'Bebidas' }).expect(201);
    await como(ventas)
      .patch('/api/categorias/1')
      .send({ nombre: 'Otra' })
      .expect(403);
  });

  it('edita y desactiva; una categoría desactivada no se asigna a productos', async () => {
    await crearCategoria({ nombre: 'Bebidas' }).expect(201);
    const editada = await como(admin)
      .patch('/api/categorias/1')
      .send({ nombre: 'Bebidas y jugos', descripcion: null })
      .expect(200);
    expect(editada.body).toMatchObject({
      nombre: 'Bebidas y jugos',
      descripcion: null,
    });

    await como(admin).patch('/api/categorias/1/desactivar').expect(200);
    expect(
      (await como(admin).get('/api/categorias').expect(200)).body,
    ).toHaveLength(0);
    expect(
      (
        await como(admin)
          .get('/api/categorias?incluirInactivas=true')
          .expect(200)
      ).body,
    ).toHaveLength(1);

    const res = await como(admin)
      .post('/api/productos')
      .send({ codigo: 'COLA', nombre: 'Gaseosa', precio: 3, idCategoria: 1 })
      .expect(422);
    expect(res.body.message).toMatch(/desactivada/);
  });

  it('los productos muestran su categoría y se pueden filtrar por ella', async () => {
    await crearCategoria({ nombre: 'Bebidas' }).expect(201);
    await crearCategoria({ nombre: 'Limpieza' }).expect(201);
    const cola = await como(admin)
      .post('/api/productos')
      .send({ codigo: 'COLA', nombre: 'Gaseosa', precio: 3, idCategoria: 1 })
      .expect(201);
    expect(cola.body).toMatchObject({ idCategoria: 1, categoria: 'Bebidas' });
    await como(admin)
      .post('/api/productos')
      .send({ codigo: 'LEJIA', nombre: 'Lejía', precio: 4, idCategoria: 2 })
      .expect(201);
    await como(admin)
      .post('/api/productos')
      .send({ codigo: 'SUELTO', nombre: 'Sin categoría', precio: 1 })
      .expect(201);

    const bebidas = await como(admin)
      .get('/api/productos?idCategoria=1')
      .expect(200);
    expect(bebidas.body.map((p: { codigo: string }) => p.codigo)).toEqual([
      'COLA',
    ]);

    // Quitar la categoría con null
    const sinCategoria = await como(admin)
      .patch(`/api/productos/${cola.body.id}`)
      .send({ idCategoria: null })
      .expect(200);
    expect(sinCategoria.body).toMatchObject({
      idCategoria: null,
      categoria: null,
    });

    // El producto con categoría se puede vender (FOR UPDATE OF p con LEFT JOIN)
    await como(admin)
      .post('/api/inventario/entradas')
      .send({ productoId: 2, cantidad: 5 })
      .expect(201);
    await como(admin)
      .post('/api/ventas')
      .send({ items: [{ productoId: 2, cantidad: 1 }] })
      .expect(201);
  });

  it('GET /api/categorias/:id devuelve 404 si no existe', async () => {
    await como(admin).get('/api/categorias/99').expect(404);
  });
});
