import {
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';

/** Token de inyección del pool de conexiones (`@Inject(PG_POOL)`). */
export const PG_POOL = 'PG_POOL';

/**
 * Módulo global que crea un único `pg.Pool` a partir de `DATABASE_URL`.
 * Los repositorios lo reciben por inyección de dependencias.
 */
@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new pg.Pool({ connectionString: config.get<string>('DATABASE_URL') }),
    },
  ],
  exports: [PG_POOL],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  /** Cierra las conexiones al apagar la aplicación. */
  async onApplicationShutdown(): Promise<void> {
    // Puede haberlo cerrado antes quien lo usó directamente (CLI o pruebas).
    if (!this.pool.ended) await this.pool.end();
  }
}
