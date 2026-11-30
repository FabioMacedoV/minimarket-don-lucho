import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ReglaNegocioError } from './regla-negocio.error.js';

/**
 * Filtro global de excepciones (sección 5 de la guía):
 * - `ReglaNegocioError` → 422 con su mensaje.
 * - `HttpException` (400, 401, 403, 404, 429…) → se respeta su código y cuerpo.
 * - Cualquier otro error (p. ej. de PostgreSQL) → se registra completo en el log del
 *   servidor y el cliente solo recibe un 500 genérico, sin detalles internos.
 */
@Catch()
export class ReglaNegocioFilter implements ExceptionFilter {
  private readonly logger = new Logger(ReglaNegocioFilter.name);

  /**
   * @param exception Lo que se haya lanzado durante la petición.
   * @param host Contexto de ejecución; de él se obtiene la respuesta HTTP.
   */
  catch(exception: unknown, host: ArgumentsHost) {
    const respuesta = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ReglaNegocioError) {
      return respuesta.status(HttpStatus.UNPROCESSABLE_ENTITY).json({
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message: exception.message,
      });
    }

    if (exception instanceof HttpException) {
      const estado = exception.getStatus();
      const cuerpo = exception.getResponse();
      return respuesta
        .status(estado)
        .json(
          typeof cuerpo === 'string'
            ? { statusCode: estado, message: cuerpo }
            : cuerpo,
        );
    }

    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    return respuesta.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Error interno del servidor',
    });
  }
}
