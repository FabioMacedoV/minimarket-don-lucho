import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { Pool } from 'pg';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PG_POOL } from '../src/database/database.module.js';

describe('Conexión a la base de pruebas', () => {
  let app: INestApplication;
  let pool: Pool;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    pool = app.get(PG_POOL);
  });

  afterAll(async () => {
    await pool?.end();
    await app?.close();
  });

  it('está conectada a bodega_test', async () => {
    const { rows } = await pool.query('SELECT current_database() AS db');
    expect(rows[0].db).toBe('bodega_test');
  });
});
