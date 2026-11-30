import { Signal, WritableSignal, computed, signal } from '@angular/core';

/** Tamaños de página que puede elegir el usuario. */
export const TAMANOS_PAGINA = [10, 25, 50] as const;

/**
 * Divide en páginas una lista que ya está en memoria (POO + signals).
 * La página actual nunca sale de rango: si la lista se achica (por un filtro o
 * una recarga), se ajusta sola a la última página disponible.
 */
export class Paginador<T> {
  readonly tamano: WritableSignal<number>;
  private readonly paginaPedida = signal(1);

  /** Cantidad total de elementos de la lista. */
  readonly total = computed(() => this.fuente().length);
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.total() / this.tamano())));
  /** Página que se está mostrando (1 en adelante). */
  readonly pagina = computed(() => Math.min(this.paginaPedida(), this.totalPaginas()));
  /** Elementos de la página actual. */
  readonly elementos = computed(() => {
    const inicio = (this.pagina() - 1) * this.tamano();
    return this.fuente().slice(inicio, inicio + this.tamano());
  });
  /** Posición (1 en adelante) del primer y del último elemento visibles. */
  readonly desde = computed(() =>
    this.total() === 0 ? 0 : (this.pagina() - 1) * this.tamano() + 1,
  );
  readonly hasta = computed(() => Math.min(this.pagina() * this.tamano(), this.total()));
  /** Hay más elementos que los que caben en la página más chica. */
  readonly necesitaControles = computed(() => this.total() > TAMANOS_PAGINA[0]);

  /**
   * Números de página para los botones: siempre la primera y la última, y las
   * vecinas de la actual; `null` marca un salto («…»).
   */
  readonly botones = computed<readonly (number | null)[]>(() => {
    const actual = this.pagina();
    const ultima = this.totalPaginas();
    const numeros = [...new Set([1, actual - 1, actual, actual + 1, ultima])]
      .filter((n) => n >= 1 && n <= ultima)
      .sort((a, b) => a - b);
    const resultado: (number | null)[] = [];
    numeros.forEach((n, i) => {
      if (i > 0 && n - numeros[i - 1]! > 1) resultado.push(null);
      resultado.push(n);
    });
    return resultado;
  });

  /**
   * @param fuente Lista completa (normalmente un signal o computed del componente).
   * @param tamanoInicial Elementos por página.
   */
  constructor(
    private readonly fuente: Signal<readonly T[]>,
    tamanoInicial: number = TAMANOS_PAGINA[0],
  ) {
    this.tamano = signal(tamanoInicial);
  }

  /** @param numero Página a mostrar; se ajusta al rango válido. */
  irA(numero: number): void {
    this.paginaPedida.set(Math.min(Math.max(1, Math.trunc(numero)), this.totalPaginas()));
  }

  anterior(): void {
    this.irA(this.pagina() - 1);
  }

  siguiente(): void {
    this.irA(this.pagina() + 1);
  }

  /** Cambia la cantidad por página y vuelve a la primera. */
  cambiarTamano(tamano: number): void {
    this.tamano.set(tamano);
    this.paginaPedida.set(1);
  }
}
