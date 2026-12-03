import {
  Component,
  ElementRef,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { formatearSoles } from '../core/dinero';
import { mensajeDeError } from '../core/errores';
import { Producto } from '../productos/producto';
import { ProductosService } from '../productos/productos.service';
import { Carrito, CarritoError, LineaCarrito } from './carrito';
import { SolicitudVenta, Venta } from './venta';
import { VentasService } from './ventas.service';

const MAXIMO_RESULTADOS = 12;

@Component({
  selector: 'app-nueva-venta',
  templateUrl: './nueva-venta.html',
  styleUrl: './nueva-venta.css',
})
export class NuevaVentaPagina implements OnInit {
  private readonly catalogo = inject(ProductosService);
  private readonly ventas = inject(VentasService);

  protected readonly carrito = new Carrito();

  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly busqueda = signal('');

  /** Error de una regla del carrito (cantidad inválida, sin stock…). */
  protected readonly errorCarrito = signal<string | null>(null);
  /** Error devuelto por la API al registrar (stock insuficiente, producto desactivado…). */
  protected readonly errorVenta = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly ventaRegistrada = signal<Venta | null>(null);
  /** Último producto agregado con el lector (o con Enter), para confirmar el «pip». */
  protected readonly ultimoAgregado = signal<string | null>(null);

  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

  constructor() {
    // Modo caja: el cursor queda listo en el buscador para escanear sin tocar el mouse.
    afterNextRender(() => this.enfocarBuscador());
  }

  /** Productos que se pueden vender ahora, filtrados por lo que se escribió. */
  protected readonly disponibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.productos().filter(
      (p) =>
        p.estaDisponibleParaVenta() &&
        (!texto ||
          p.codigo.toLowerCase().includes(texto) ||
          p.nombre.toLowerCase().includes(texto)),
    );
  });
  protected readonly resultados = computed(() => this.disponibles().slice(0, MAXIMO_RESULTADOS));

  ngOnInit(): void {
    this.cargarProductos();
  }

  /** Carga el catálogo y deja el carrito con el stock y los precios más recientes. */
  protected cargarProductos(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.catalogo.listar().subscribe({
      next: (lista) => {
        this.productos.set(lista);
        this.carrito.sincronizar(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.errorCarga.set(mensajeDeError(e, 'No se pudieron cargar los productos'));
        this.cargando.set(false);
      },
    });
  }

  protected agregar(producto: Producto): void {
    this.ultimoAgregado.set(null);
    this.intentar(() => this.carrito.agregar(producto));
  }

  /**
   * Enter en el buscador: es lo que envía el lector de código de barras al terminar.
   * - Si el texto es exactamente el código de un producto, lo agrega (o le suma 1).
   * - Si no, y la búsqueda deja un solo producto disponible, agrega ese.
   * Luego limpia el buscador para el siguiente escaneo.
   */
  protected escanear(): void {
    const texto = this.busqueda().trim();
    if (texto === '') return;
    const exacto = this.productos().find(
      (p) => p.activo && p.codigo.toLowerCase() === texto.toLowerCase(),
    );
    const unico = this.disponibles().length === 1 ? this.disponibles()[0] : undefined;
    const producto = exacto ?? unico;

    if (!producto) {
      this.ultimoAgregado.set(null);
      this.errorCarrito.set(
        this.disponibles().length === 0
          ? `No hay un producto disponible con el código «${texto}».`
          : 'Hay varios productos que coinciden: elige uno de la lista.',
      );
      return;
    }
    const agregado = this.intentar(() => this.carrito.agregar(producto));
    this.ultimoAgregado.set(agregado ? producto.nombre : null);
    if (agregado) {
      this.limpiarBuscador();
    }
  }

  private enfocarBuscador(): void {
    this.buscador()?.nativeElement.focus();
  }

  /**
   * Vacía el buscador para el siguiente escaneo. Se limpia también el elemento:
   * el lector teclea tan rápido que el valor de la pantalla puede ir por delante del signal.
   */
  private limpiarBuscador(): void {
    this.busqueda.set('');
    const campo = this.buscador()?.nativeElement;
    if (campo) campo.value = '';
    this.enfocarBuscador();
  }

  protected cambiarCantidad(linea: LineaCarrito, entrada: HTMLInputElement): void {
    const ok = this.intentar(() =>
      this.carrito.cambiarCantidad(linea.producto.id, entrada.valueAsNumber),
    );
    if (!ok) {
      // Se descarta lo escrito y se vuelve a mostrar la cantidad vigente.
      entrada.value = String(linea.cantidad);
    }
  }

  protected subtotal(linea: LineaCarrito): string {
    return formatearSoles(linea.cantidad * linea.producto.precioCentimos);
  }

  protected quitar(linea: LineaCarrito): void {
    this.errorCarrito.set(null);
    this.carrito.quitar(linea.producto.id);
  }

  protected vaciar(): void {
    this.errorCarrito.set(null);
    this.errorVenta.set(null);
    this.carrito.vaciar();
  }

  protected registrar(): void {
    this.errorVenta.set(null);
    this.ventaRegistrada.set(null);

    let solicitud: SolicitudVenta;
    try {
      solicitud = this.carrito.aSolicitud();
    } catch (e) {
      this.errorVenta.set(mensajeDeError(e));
      return;
    }

    this.enviando.set(true);
    this.ventas.registrar(solicitud).subscribe({
      next: (venta) => {
        this.enviando.set(false);
        this.ventaRegistrada.set(venta);
        this.carrito.vaciar();
        this.ultimoAgregado.set(null);
        this.limpiarBuscador();
        this.cargarProductos();
      },
      error: (e) => {
        this.enviando.set(false);
        this.errorVenta.set(mensajeDeError(e, 'No se pudo registrar la venta'));
        // El stock pudo haber cambiado: se refresca para que el cajero vea la realidad.
        this.cargarProductos();
      },
    });
  }

  protected cerrarConfirmacion(): void {
    this.ventaRegistrada.set(null);
  }

  /** Ejecuta una operación del carrito mostrando su error en pantalla; devuelve si funcionó. */
  private intentar(operacion: () => void): boolean {
    this.errorCarrito.set(null);
    this.errorVenta.set(null);
    this.ventaRegistrada.set(null);
    try {
      operacion();
      return true;
    } catch (e) {
      if (e instanceof CarritoError) {
        this.errorCarrito.set(e.message);
        return false;
      }
      throw e;
    }
  }
}
