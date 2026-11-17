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

describe('Ventas (e2e)', () => {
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

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  const vender = (items: unknown) => http().post('/api/ventas').send({ items });

  /** Crea un producto con stock inicial mediante la API (entrada de apertura). */
  async function crearProducto(
    codigo: string,
    nombre: string,
    precio: number,
    stock: number,
  ) {
    const res = await http()
      .post('/api/productos')
      .send({ codigo, nombre, precio, stockMinimo: 2 });
    expect(res.status).toBe(201);
    if (stock > 0) {
      await http()
        .post('/api/inventario/entradas')
        .send({ productoId: res.body.id, cantidad: stock })
        .expect(201);
    }
    return res.body.id as number;
  }

  const contar = async (tabla: string) =>
    (await pool.query(`SELECT count(*)::int AS n FROM ${tabla}`)).rows[0]
      .n as number;
  const stockEnBd = async (id: number) =>
    (await pool.query('SELECT stock FROM productos WHERE id = $1', [id])).rows[0]
      .stock as number;

  /** Estado completo de la base, para comprobar que un caso rechazado no deja ningún rastro. */
  const fotoDeLaBase = async () => ({
    ventas: await contar('ventas'),
    detalles: await contar('detalles_ventas'),
    movimientos: await contar('movimientos_inventario'),
    stock: (await pool.query('SELECT id, stock FROM productos ORDER BY id'))
      .rows,
  });

  describe('venta válida', () => {
    it('ejemplo del documento: 10 botellas a S/ 2.00, vender 3 → total 6.00 y stock 7; entrada de 12 → 19', async () => {
      const agua = await crearProducto('AGUA', 'Agua 500 ml', 2, 10);

      const res = await vender([{ productoId: agua, cantidad: 3 }]).expect(201);
      expect(res.body.total).toBe('6.00');
      expect(res.body.cantidadArticulos).toBe(3);
      expect(res.body.detalles).toEqual([
        expect.objectContaining({
          productoId: agua,
          productoCodigo: 'AGUA',
          cantidad: 3,
          precioVendido: '2.00',
          subtotal: '6.00',
        }),
      ]);
      expect(await stockEnBd(agua)).toBe(7);

      await http()
        .post('/api/inventario/entradas')
        .send({ productoId: agua, cantidad: 12 })
        .expect(201);
      expect(await stockEnBd(agua)).toBe(19);
    });

    it('guarda venta, detalle y un movimiento SALIDA ligado a la venta', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const res = await vender([{ productoId: agua, cantidad: 3 }]).expect(201);

      expect(await contar('ventas')).toBe(1);
      expect(await contar('detalles_ventas')).toBe(1);
      const { rows } = await pool.query(
        `SELECT id_producto, tipo, cantidad, id_venta FROM movimientos_inventario
         WHERE tipo = 'SALIDA'`,
      );
      expect(rows).toEqual([
        {
          id_producto: agua,
          tipo: 'SALIDA',
          cantidad: 3,
          id_venta: res.body.id,
        },
      ]);
    });

    it('vende varios productos en una sola operación y calcula el total sin errores de redondeo', async () => {
      const a = await crearProducto('A', 'Galleta', 0.1, 10);
      const b = await crearProducto('B', 'Arroz', 4.5, 10);
      const c = await crearProducto('C', 'Aceite', 19.99, 10);

      const res = await vender([
        { productoId: a, cantidad: 3 },
        { productoId: b, cantidad: 2 },
        { productoId: c, cantidad: 3 },
      ]).expect(201);
      // 0.30 + 9.00 + 59.97
      expect(res.body.total).toBe('69.27');
      expect(res.body.detalles).toHaveLength(3);
      expect(await contar('movimientos_inventario')).toBe(3 + 3);
      const { rows } = await pool.query('SELECT total FROM ventas');
      expect(rows[0].total).toBe('69.27');
    });

    it('permite vender exactamente todo el stock y entonces aparece en stock bajo', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 4);
      await vender([{ productoId: agua, cantidad: 4 }]).expect(201);
      expect(await stockEnBd(agua)).toBe(0);
      const bajos = await http().get('/api/productos/stock-bajo').expect(200);
      expect(bajos.body.map((p: { id: number }) => p.id)).toEqual([agua]);
    });

    it('suma las cantidades si el mismo producto viene repetido', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const res = await vender([
        { productoId: agua, cantidad: 2 },
        { productoId: agua, cantidad: 3 },
      ]).expect(201);
      expect(res.body.detalles).toHaveLength(1);
      expect(res.body.detalles[0].cantidad).toBe(5);
      expect(await stockEnBd(agua)).toBe(5);
    });

    it('ignora cualquier precio enviado por el cliente: manda el del catálogo', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const res = await vender([
        { productoId: agua, cantidad: 1, precio: 0.01 },
      ]).expect(201);
      expect(res.body.detalles[0].precioVendido).toBe('2.00');
      expect(res.body.total).toBe('2.00');
    });

    it('el precio de la venta queda congelado aunque el catálogo cambie después', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const { body: venta } = await vender([
        { productoId: agua, cantidad: 3 },
      ]).expect(201);

      await http()
        .patch(`/api/productos/${agua}`)
        .send({ precio: 5 })
        .expect(200);

      const leida = await http().get(`/api/ventas/${venta.id}`).expect(200);
      expect(leida.body.total).toBe('6.00');
      expect(leida.body.detalles[0].precioVendido).toBe('2.00');
      // Y una venta nueva sí usa el precio nuevo.
      const nueva = await vender([{ productoId: agua, cantidad: 1 }]).expect(
        201,
      );
      expect(nueva.body.total).toBe('5.00');
    });
  });

  describe('pedido que supera el stock', () => {
    it('se rechaza con 422 y mensaje claro, sin dejar registros ni cambios de stock', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 5);
      const antes = await fotoDeLaBase();

      const res = await vender([{ productoId: agua, cantidad: 6 }]).expect(422);
      expect(res.body.message).toMatch(
        /Stock insuficiente.*disponible 5, solicitado 6/,
      );
      expect(await fotoDeLaBase()).toEqual(antes);
    });

    it('si un solo producto no alcanza, ningún otro producto de la venta se descuenta', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const cafe = await crearProducto('CAFE', 'Café', 9.9, 1);
      const antes = await fotoDeLaBase();

      await vender([
        { productoId: agua, cantidad: 4 },
        { productoId: cafe, cantidad: 2 },
      ]).expect(422);
      expect(await fotoDeLaBase()).toEqual(antes);
    });
  });

  describe('cantidad incorrecta', () => {
    it.each([0, -3, 2.5, '2', null])(
      'rechaza la cantidad %j con 400 sin dejar rastro',
      async (cantidad) => {
        const agua = await crearProducto('AGUA', 'Agua', 2, 10);
        const antes = await fotoDeLaBase();
        await vender([{ productoId: agua, cantidad }]).expect(400);
        expect(await fotoDeLaBase()).toEqual(antes);
      },
    );

    it('rechaza pedidos mal formados', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const antes = await fotoDeLaBase();
      await vender([]).expect(400);
      await vender('agua').expect(400);
      await http().post('/api/ventas').send({}).expect(400);
      await vender([{ cantidad: 1 }]).expect(400);
      await vender([{ productoId: 'x', cantidad: 1 }]).expect(400);
      await vender([{ productoId: agua, cantidad: 100_001 }]).expect(400);
      expect(await fotoDeLaBase()).toEqual(antes);
    });

    it('rechaza productos inexistentes (404) y desactivados (422)', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const antes = await fotoDeLaBase();

      const noExiste = await vender([{ productoId: 999, cantidad: 1 }]).expect(
        404,
      );
      expect(noExiste.body.message).toMatch(/No existe el producto/);

      await http().patch(`/api/productos/${agua}/desactivar`).expect(200);
      const inactivo = await vender([{ productoId: agua, cantidad: 1 }]).expect(
        422,
      );
      expect(inactivo.body.message).toMatch(/desactivado/);
      expect(await fotoDeLaBase()).toEqual(antes);
    });
  });

  describe('error durante el guardado', () => {
    it('si falla el último paso (movimiento de salida) se deshace TODA la venta', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const cafe = await crearProducto('CAFE', 'Café', 9.9, 5);
      const antes = await fotoDeLaBase();

      // Falla al registrar el segundo movimiento: la venta, los detalles, el stock de
      // ambos productos y el primer movimiento ya estaban escritos dentro de la transacción.
      const repositorio = app.get(InventarioRepository);
      const original = repositorio.registrar.bind(repositorio);
      let llamadas = 0;
      vi.spyOn(repositorio, 'registrar').mockImplementation((...args) => {
        llamadas += 1;
        if (llamadas === 2) return Promise.reject(new Error('fallo simulado'));
        return original(...args);
      });

      const res = await vender([
        { productoId: agua, cantidad: 3 },
        { productoId: cafe, cantidad: 2 },
      ]).expect(500);
      expect(res.body.message).toBe('Error interno del servidor');
      expect(llamadas).toBe(2);
      expect(await fotoDeLaBase()).toEqual(antes);

      // El sistema sigue funcionando después del fallo y no se agotó el pool.
      vi.restoreAllMocks();
      await vender([{ productoId: agua, cantidad: 3 }]).expect(201);
      expect(await stockEnBd(agua)).toBe(7);
    });
  });

  describe('concurrencia', () => {
    it('dos ventas simultáneas por las últimas unidades: solo una se confirma', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 5);
      const [r1, r2] = await Promise.all([
        vender([{ productoId: agua, cantidad: 3 }]),
        vender([{ productoId: agua, cantidad: 3 }]),
      ]);
      expect([r1.status, r2.status].sort((x, y) => x - y)).toEqual([201, 422]);
      expect(await stockEnBd(agua)).toBe(2);
      expect(await contar('ventas')).toBe(1);
      expect(await contar('movimientos_inventario')).toBe(1 + 1); // apertura + una salida
    });

    it('30 ventas simultáneas de 1 unidad con stock 20: exactamente 20 se confirman', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 20);
      const respuestas = await Promise.all(
        Array.from({ length: 30 }, () =>
          vender([{ productoId: agua, cantidad: 1 }]),
        ),
      );
      const ok = respuestas.filter((r) => r.status === 201).length;
      const rechazadas = respuestas.filter((r) => r.status === 422).length;
      expect(ok).toBe(20);
      expect(rechazadas).toBe(10);
      expect(await stockEnBd(agua)).toBe(0);
      expect(await contar('ventas')).toBe(20);
    });

    it('ventas simultáneas con los mismos productos en orden opuesto no se bloquean entre sí', async () => {
      const a = await crearProducto('A', 'Arroz', 4, 100);
      const b = await crearProducto('B', 'Azúcar', 3, 100);
      const respuestas = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          vender(
            i % 2 === 0
              ? [
                  { productoId: a, cantidad: 1 },
                  { productoId: b, cantidad: 1 },
                ]
              : [
                  { productoId: b, cantidad: 1 },
                  { productoId: a, cantidad: 1 },
                ],
          ),
        ),
      );
      expect(respuestas.every((r) => r.status === 201)).toBe(true);
      expect(await stockEnBd(a)).toBe(80);
      expect(await stockEnBd(b)).toBe(80);
    });

    it('una venta y una entrada simultáneas del mismo producto no pierden ninguna', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const [venta, entrada] = await Promise.all([
        vender([{ productoId: agua, cantidad: 4 }]),
        http()
          .post('/api/inventario/entradas')
          .send({ productoId: agua, cantidad: 6 }),
      ]);
      expect(venta.status).toBe(201);
      expect(entrada.status).toBe(201);
      expect(await stockEnBd(agua)).toBe(12);
    });
  });

  describe('integridad del inventario', () => {
    it('el stock de cada producto siempre coincide con la suma de sus movimientos', async () => {
      const a = await crearProducto('A', 'Arroz', 4, 30);
      const b = await crearProducto('B', 'Azúcar', 3, 15);
      await vender([
        { productoId: a, cantidad: 5 },
        { productoId: b, cantidad: 2 },
      ]).expect(201);
      await vender([{ productoId: a, cantidad: 100 }]).expect(422);
      await http()
        .post('/api/inventario/entradas')
        .send({ productoId: b, cantidad: 8 })
        .expect(201);
      await vender([{ productoId: b, cantidad: 10 }]).expect(201);

      const { rows } = await pool.query(
        `SELECT p.id, p.stock,
                COALESCE(SUM(CASE m.tipo WHEN 'ENTRADA' THEN m.cantidad ELSE -m.cantidad END), 0)::int AS calculado
         FROM productos p LEFT JOIN movimientos_inventario m ON m.id_producto = p.id
         GROUP BY p.id, p.stock ORDER BY p.id`,
      );
      expect(rows).toEqual([
        { id: a, stock: 25, calculado: 25 },
        { id: b, stock: 11, calculado: 11 },
      ]);
    });

    it('el total de cada venta coincide con la suma de sus detalles', async () => {
      const a = await crearProducto('A', 'Galleta', 0.35, 100);
      await vender([{ productoId: a, cantidad: 7 }]).expect(201);
      const { rows } = await pool.query(
        `SELECT v.total, sum(d.cantidad * d.precio_vendido) AS suma
         FROM ventas v JOIN detalles_ventas d ON d.id_venta = v.id GROUP BY v.id, v.total`,
      );
      expect(rows[0].total).toBe('2.45');
      expect(rows[0].suma).toBe('2.45');
    });
  });

  describe('consultas', () => {
    it('GET /:id devuelve la venta con su detalle; 404 si no existe; 400 si el id es inválido', async () => {
      const agua = await crearProducto('AGUA', 'Agua', 2, 10);
      const { body } = await vender([{ productoId: agua, cantidad: 3 }]).expect(
        201,
      );
      const res = await http().get(`/api/ventas/${body.id}`).expect(200);
      expect(res.body).toMatchObject({
        id: body.id,
        total: '6.00',
        cantidadArticulos: 3,
      });
      expect(res.body.detalles[0].productoNombre).toBe('Agua');

      const falta = await http().get('/api/ventas/999').expect(404);
      expect(falta.body.message).toMatch(/No existe la venta/);
      await http().get('/api/ventas/abc').expect(400);
    });

    describe('listado por fecha', () => {
      beforeEach(async () => {
        const a = await crearProducto('A', 'Arroz', 4, 100);
        await vender([{ productoId: a, cantidad: 1 }]).expect(201); // id 1 → 4.00
        await vender([{ productoId: a, cantidad: 2 }]).expect(201); // id 2 → 8.00
        await vender([{ productoId: a, cantidad: 3 }]).expect(201); // id 3 → 12.00
        // Fechas fijas para que las pruebas no dependan del día en que se ejecutan.
        // La venta 1 ocurre a las 22:30 del 27 de octubre en Lima (= 03:30 UTC del 28).
        await pool.query(
          `UPDATE ventas SET fecha = CASE id
             WHEN 1 THEN '2026-10-28T03:30:00Z'::timestamptz
             WHEN 2 THEN '2026-10-28T15:00:00Z'::timestamptz
             ELSE '2026-10-30T15:00:00Z'::timestamptz END`,
        );
      });

      const listar = (query = '') => http().get(`/api/ventas${query}`);
      const ids = (cuerpo: { ventas: { id: number }[] }) =>
        cuerpo.ventas.map((v) => v.id);

      it('lista las ventas de más reciente a más antigua, con detalle y resumen', async () => {
        const res = await listar().expect(200);
        expect(ids(res.body)).toEqual([3, 2, 1]);
        expect(res.body.cantidadVentas).toBe(3);
        expect(res.body.totalVendido).toBe('24.00');
        expect(res.body.ventas[0].detalles[0]).toMatchObject({
          productoCodigo: 'A',
          cantidad: 3,
        });
      });

      it('filtra por un día del negocio (zona America/Lima), con el total de ese día', async () => {
        const dia27 = await listar('?desde=2026-10-27&hasta=2026-10-27').expect(
          200,
        );
        expect(ids(dia27.body)).toEqual([1]);
        expect(dia27.body.totalVendido).toBe('4.00');

        const dia28 = await listar('?desde=2026-10-28&hasta=2026-10-28').expect(
          200,
        );
        expect(ids(dia28.body)).toEqual([2]);
        expect(dia28.body.totalVendido).toBe('8.00');
      });

      it('filtra por rango inclusive y con extremos abiertos', async () => {
        expect(
          ids(
            (await listar('?desde=2026-10-27&hasta=2026-10-28').expect(200))
              .body,
          ),
        ).toEqual([2, 1]);
        expect(
          ids((await listar('?desde=2026-10-29').expect(200)).body),
        ).toEqual([3]);
        expect(
          ids((await listar('?hasta=2026-10-27').expect(200)).body),
        ).toEqual([1]);
      });

      it('un día sin ventas devuelve lista vacía y total 0.00', async () => {
        const res = await listar('?desde=2026-01-01&hasta=2026-01-01').expect(
          200,
        );
        expect(res.body).toEqual({
          ventas: [],
          cantidadVentas: 0,
          totalVendido: '0.00',
        });
      });

      it('el límite recorta la lista pero el resumen cuenta todas las ventas del filtro', async () => {
        const res = await listar('?limite=1').expect(200);
        expect(ids(res.body)).toEqual([3]);
        expect(res.body.cantidadVentas).toBe(3);
        expect(res.body.totalVendido).toBe('24.00');
      });

      it('rechaza filtros inválidos con 400 y rangos invertidos con 422', async () => {
        await listar('?desde=28-10-2026').expect(400);
        await listar('?hasta=2026-02-31').expect(400);
        await listar('?limite=0').expect(400);
        const res = await listar('?desde=2026-10-30&hasta=2026-10-01').expect(
          422,
        );
        expect(res.body.message).toMatch(/no puede ser posterior/);
      });
    });
  });
});
