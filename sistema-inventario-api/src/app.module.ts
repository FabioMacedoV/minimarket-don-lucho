import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ReglaNegocioFilter } from './common/regla-negocio.filter.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriasModule } from './categorias/categorias.module.js';
import { DatabaseModule } from './database/database.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { InventarioModule } from './inventario/inventario.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { ReportesModule } from './reportes/reportes.module.js';
import { VentasModule } from './ventas/ventas.module.js';

/**
 * Módulo raíz: carga la configuración (`.env`), la conexión a PostgreSQL y los
 * módulos de negocio, y registra globalmente la validación de DTOs y el filtro de errores.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    DatabaseModule,
    UsuariosModule,
    AuthModule,
    CategoriasModule,
    ProductosModule,
    InventarioModule,
    VentasModule,
    ReportesModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
    { provide: APP_FILTER, useClass: ReglaNegocioFilter },
  ],
})
export class AppModule {}
