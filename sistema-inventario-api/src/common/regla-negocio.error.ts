/**
 * Error de regla de negocio (p. ej. stock insuficiente). Lo lanzan entidades y servicios;
 * el filtro global lo traduce a HTTP 422 con un mensaje seguro para el usuario.
 */
export class ReglaNegocioError extends Error {
  /** @param mensaje Texto en español que verá el usuario. */
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ReglaNegocioError';
  }
}
