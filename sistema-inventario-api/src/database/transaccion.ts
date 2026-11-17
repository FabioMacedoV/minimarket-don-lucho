import type { Pool, PoolClient } from 'pg';

/** Cualquier objeto que pueda ejecutar SQL: el pool o un cliente dentro de una transacción. */
export type Consultable = Pick<Pool | PoolClient, 'query'>;

/**
 * Ejecuta `trabajo` dentro de una transacción (BEGIN/COMMIT). Si algo falla hace
 * ROLLBACK y relanza el error, así nunca quedan registros a medias.
 * @param pool Pool de conexiones.
 * @param trabajo Función que recibe el cliente de la transacción.
 * @returns Lo que devuelva `trabajo`.
 */
export async function enTransaccion<T>(
  pool: Pool,
  trabajo: (cliente: PoolClient) => Promise<T>,
): Promise<T> {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await trabajo(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}
