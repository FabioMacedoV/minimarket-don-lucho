import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte un error en un mensaje en español para mostrar al usuario.
 * La API responde `{ statusCode, message }`, donde `message` puede ser un texto o una lista
 * (errores de validación).
 */
export function mensajeDeError(error: unknown, porDefecto = 'Ocurrió un error inesperado'): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Si estuvo inactivo, puede tardar hasta un minuto en despertar: inténtalo de nuevo.';
    }
    const mensaje: unknown = error.error?.message;
    if (typeof mensaje === 'string' && mensaje.trim()) {
      return mensaje;
    }
    if (Array.isArray(mensaje) && mensaje.length > 0) {
      return mensaje.join('. ');
    }
    return `${porDefecto} (error ${error.status})`;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return porDefecto;
}
