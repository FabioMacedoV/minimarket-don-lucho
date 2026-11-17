import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const { rows } = await pool.query('SELECT current_database() AS db, now() AS hora');
  console.log('Conexión OK:', rows[0]);
} catch (e) {
  console.error('Falló la conexión:', e.message);
} finally {
  await pool.end();
}