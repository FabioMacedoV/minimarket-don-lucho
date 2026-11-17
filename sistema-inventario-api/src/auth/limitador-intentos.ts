const LIMITE_DE_CLAVES = 1000;

/** Cuenta los intentos fallidos recientes por clave (aquí, el nombre de usuario). */
export class LimitadorIntentos {
  private readonly fallos = new Map<string, number[]>();

  constructor(
    private readonly maximoIntentos = 5,
    private readonly ventanaMs = 15 * 60 * 1000,
    private readonly ahora: () => number = Date.now,
  ) {}

  estaBloqueado(clave: string): boolean {
    return this.recientes(clave).length >= this.maximoIntentos;
  }

  registrarFallo(clave: string): void {
    if (this.fallos.size >= LIMITE_DE_CLAVES) {
      this.limpiar();
    }
    this.fallos.set(clave, [...this.recientes(clave), this.ahora()]);
  }

  reiniciar(clave: string): void {
    this.fallos.delete(clave);
  }

  private recientes(clave: string): number[] {
    const desde = this.ahora() - this.ventanaMs;
    return (this.fallos.get(clave) ?? []).filter((momento) => momento > desde);
  }

  private limpiar(): void {
    for (const clave of this.fallos.keys()) {
      if (this.recientes(clave).length === 0) {
        this.fallos.delete(clave);
      }
    }
  }
}
