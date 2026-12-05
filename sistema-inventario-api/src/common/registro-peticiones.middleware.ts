import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const registro = new Logger('HTTP');

/**
 * Middleware que deja en el log del servidor una línea por petición:
 * `POST /api/ventas 201 35ms`. No registra cuerpos ni cabeceras, para no filtrar
 * contraseñas ni tokens. Los 5xx se registran como error y los 4xx como advertencia.
 * En pruebas automáticas (`NODE_ENV=test`) no escribe nada.
 * @param solicitud Petición entrante.
 * @param respuesta Respuesta que se enviará.
 * @param siguiente Continúa con el resto de la cadena.
 */
export function registrarPeticiones(
  solicitud: Request,
  respuesta: Response,
  siguiente: NextFunction,
): void {
  if (process.env.NODE_ENV === 'test') {
    siguiente();
    return;
  }
  const inicio = process.hrtime.bigint();
  respuesta.on('finish', () => {
    const milisegundos = Number(process.hrtime.bigint() - inicio) / 1_000_000;
    // originalUrl sin la cadena de consulta: los filtros pueden ser largos y no aportan.
    const ruta = solicitud.originalUrl.split('?')[0];
    const linea = `${solicitud.method} ${ruta} ${respuesta.statusCode} ${milisegundos.toFixed(0)}ms`;
    if (respuesta.statusCode >= 500) registro.error(linea);
    else if (respuesta.statusCode >= 400) registro.warn(linea);
    else registro.log(linea);
  });
  siguiente();
}
