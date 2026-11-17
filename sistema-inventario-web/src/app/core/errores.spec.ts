import { HttpErrorResponse } from '@angular/common/http';
import { mensajeDeError } from './errores';

const respuesta = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

describe('mensajeDeError', () => {
  it('usa el mensaje de texto que envía la API', () => {
    const error = respuesta(422, { statusCode: 422, message: 'Stock insuficiente para "Agua"' });
    expect(mensajeDeError(error)).toBe('Stock insuficiente para "Agua"');
  });

  it('une los mensajes de validación cuando vienen en lista', () => {
    const error = respuesta(400, {
      message: ['El precio no puede ser negativo', 'El nombre es obligatorio'],
    });
    expect(mensajeDeError(error)).toBe('El precio no puede ser negativo. El nombre es obligatorio');
  });

  it('avisa que no hay conexión cuando el estado es 0', () => {
    expect(mensajeDeError(respuesta(0, null))).toMatch(/No se pudo conectar con el servidor/);
  });

  it('usa el texto por defecto con el código si la respuesta no trae mensaje', () => {
    expect(mensajeDeError(respuesta(500, null))).toBe('Ocurrió un error inesperado (error 500)');
    expect(mensajeDeError(respuesta(500, {}), 'No se pudo guardar')).toBe(
      'No se pudo guardar (error 500)',
    );
  });

  it('acepta errores normales y valores desconocidos', () => {
    expect(mensajeDeError(new Error('Cantidad inválida'))).toBe('Cantidad inválida');
    expect(mensajeDeError('algo')).toBe('Ocurrió un error inesperado');
    expect(mensajeDeError(undefined, 'Falló')).toBe('Falló');
  });
});
