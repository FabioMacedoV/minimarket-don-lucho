import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { Rol } from '../src/usuarios/rol.js';
import { conSesion, tokenDe } from './sesion.js';
import { configurarApp } from '../src/configurar-app.js';
import { PG_POOL } from '../src/database/database.module.js';

describe('Productos (e2e)', () => {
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
  });

  afterAll(async () => {
    await app?.close();
  });

  const crear = (cuerpo: object) => http().post('/api/productos').send(cuerpo);
  const agua = {
    codigo: 'AGUA-500',
    nombre: 'Agua 500 ml',
    precio: 2,
    stockMinimo: 5,
  };

  it('POST crea un producto con stock 0 y precio con dos decimales', async () => {
    const res = await crear(agua).expect(201);
    expect(res.body).toEqual({
      id: 1,
      codigo: 'AGUA-500',
      nombre: 'Agua 500 ml',
      precio: '2.00',
      stock: 0,
      stockMinimo: 5,
      activo: true,
      stockBajo: true,
      idCategoria: null,
      categoria: null,
    });
  });

  it('POST rechaza un código duplicado con 422 y deja un solo registro', async () => {
    await crear(agua).expect(201);
    const res = await crear({ ...agua, nombre: 'Otra agua' }).expect(422);
    expect(res.body.message).toMatch(/Ya existe un producto con el código/);
    const { rows } = await pool.query(
      'SELECT count(*)::int AS n FROM productos',
    );
    expect(rows[0].n).toBe(1);
  });

  it('POST rechaza precio negativo, vacío o con 3 decimales con 400', async () => {
    for (const precio of [-1, '', 1.234]) {
      const res = await crear({ ...agua, precio }).expect(400);
      expect(res.body.message.join(' ')).toMatch(/precio/i);
    }
  });

  it('POST rechaza campos obligatorios vacíos y descarta campos desconocidos', async () => {
    // El código ya no es obligatorio: vacío significa «generar uno interno».
    await crear({ ...agua, nombre: '' }).expect(400);
    await crear({ ...agua, precio: undefined }).expect(400);
    const res = await crear({ ...agua, stock: 999, activo: false }).expect(201);
    expect(res.body.stock).toBe(0);
    expect(res.body.activo).toBe(true);
  });

  it('GET /:id devuelve el producto y 404 si no existe', async () => {
    await crear(agua);
    const ok = await http().get('/api/productos/1').expect(200);
    expect(ok.body.codigo).toBe('AGUA-500');
    const falta = await http().get('/api/productos/99').expect(404);
    expect(falta.body.message).toMatch(/No existe el producto/);
    await http().get('/api/productos/abc').expect(400);
  });

  it('PATCH actualiza nombre, precio y stock mínimo, pero no el código ni el stock', async () => {
    await crear(agua);
    const res = await http()
      .patch('/api/productos/1')
      .send({
        nombre: 'Agua mineral',
        precio: 2.5,
        stockMinimo: 10,
        stock: 500,
      })
      .expect(200);
    expect(res.body).toMatchObject({
      codigo: 'AGUA-500',
      nombre: 'Agua mineral',
      precio: '2.50',
      stockMinimo: 10,
      stock: 0,
    });
    const { rows } = await pool.query(
      'SELECT stock, precio FROM productos WHERE id = 1',
    );
    expect(rows[0]).toEqual({ stock: 0, precio: '2.50' });
  });

  it('PATCH rechaza datos inválidos sin modificar el producto', async () => {
    await crear(agua);
    await http().patch('/api/productos/1').send({ precio: -5 }).expect(400);
    const { rows } = await pool.query(
      'SELECT precio FROM productos WHERE id = 1',
    );
    expect(rows[0].precio).toBe('2.00');
  });

  it('desactivar no borra: el producto sale del listado pero sigue en la base', async () => {
    await crear(agua);
    await http().patch('/api/productos/1/desactivar').expect(200);

    const activos = await http().get('/api/productos').expect(200);
    expect(activos.body).toHaveLength(0);
    const todos = await http()
      .get('/api/productos?incluirInactivos=true')
      .expect(200);
    expect(todos.body).toHaveLength(1);
    expect(todos.body[0].activo).toBe(false);

    await http().patch('/api/productos/1/activar').expect(200);
    const de_nuevo = await http().get('/api/productos').expect(200);
    expect(de_nuevo.body).toHaveLength(1);
  });

  it('GET busca por código o nombre sin distinguir mayúsculas', async () => {
    await crear(agua);
    await crear({ codigo: 'ARR-1', nombre: 'Arroz costeño', precio: 4 });
    const porNombre = await http().get('/api/productos?busqueda=ARROZ');
    expect(porNombre.body.map((p: { codigo: string }) => p.codigo)).toEqual([
      'ARR-1',
    ]);
    const porCodigo = await http().get('/api/productos?busqueda=agua-5');
    expect(porCodigo.body.map((p: { codigo: string }) => p.codigo)).toEqual([
      'AGUA-500',
    ]);
  });

  it('GET /stock-bajo lista activos con stock <= mínimo (incluye el caso de igualdad)', async () => {
    await crear({
      codigo: 'IGUAL',
      nombre: 'Igual al mínimo',
      precio: 1,
      stockMinimo: 5,
    });
    await crear({
      codigo: 'SOBRA',
      nombre: 'Con stock de sobra',
      precio: 1,
      stockMinimo: 5,
    });
    await crear({
      codigo: 'BAJA',
      nombre: 'Desactivado',
      precio: 1,
      stockMinimo: 5,
    });
    await pool.query("UPDATE productos SET stock = 5 WHERE codigo = 'IGUAL'");
    await pool.query("UPDATE productos SET stock = 6 WHERE codigo = 'SOBRA'");
    await http().patch('/api/productos/3/desactivar').expect(200);

    const res = await http().get('/api/productos/stock-bajo').expect(200);
    expect(res.body.map((p: { codigo: string }) => p.codigo)).toEqual([
      'IGUAL',
    ]);
  });

  describe('código de barras', () => {
    it('acepta un EAN-13 válido y rechaza uno mal escrito', async () => {
      await crear({ ...agua, codigo: '7750182001397' }).expect(201);
      const res = await crear({ ...agua, codigo: '7750182001390' }).expect(422);
      expect(res.body.message).toMatch(/no es válido/);
      await crear({ ...agua, codigo: 'con espacio' }).expect(400);
    });

    it('sin código genera uno interno por categoría, con correlativo', async () => {
      const cat = await http()
        .post('/api/categorias')
        .send({ nombre: 'Lácteos' })
        .expect(201);
      const a = await crear({
        nombre: 'Queso fresco',
        precio: 9,
        idCategoria: cat.body.id,
      }).expect(201);
      const b = await crear({
        codigo: '',
        nombre: 'Yogur',
        precio: 7,
        idCategoria: cat.body.id,
      }).expect(201);
      const c = await crear({ nombre: 'Pan suelto', precio: 0.3 }).expect(201);
      expect([a.body.codigo, b.body.codigo, c.body.codigo]).toEqual([
        'LAC-001',
        'LAC-002',
        'INT-001',
      ]);
    });
  });
});
