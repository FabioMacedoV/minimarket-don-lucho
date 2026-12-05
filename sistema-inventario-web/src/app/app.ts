import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Rol } from './auth/rol';
import { SesionService } from './auth/sesion.service';

/** Trazos (viewBox 24×24) de los íconos del menú, dibujados con línea. */
const ICONOS = {
  inicio: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  nuevaVenta: 'M3 4h2l2.4 11h11L21 7H7M10 20h.01M18 20h.01M14 8v4M12 10h4',
  ventas: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 16h3',
  productos: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10',
  categorias: 'M3 12V4h8l10 10-8 8L3 12zM7.5 7.5h.01',
  inventario: 'M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10',
  usuarios:
    'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 20v-2a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
} as const;

interface EnlaceMenu {
  ruta: string;
  texto: string;
  /** Sección del menú lateral a la que pertenece. */
  grupo: string;
  icono: string;
  /** Sin roles, lo ve cualquier usuario con sesión. */
  roles?: readonly Rol[];
}

const ENLACES: readonly EnlaceMenu[] = [
  { ruta: '/inicio', texto: 'Inicio', grupo: 'General', icono: ICONOS.inicio },
  {
    ruta: '/ventas/nueva',
    texto: 'Nueva venta',
    grupo: 'Comercial',
    icono: ICONOS.nuevaVenta,
    roles: [Rol.VENTAS],
  },
  {
    ruta: '/ventas',
    texto: 'Ventas',
    grupo: 'Comercial',
    icono: ICONOS.ventas,
    roles: [Rol.VENTAS],
  },
  { ruta: '/productos', texto: 'Productos', grupo: 'Catálogo', icono: ICONOS.productos },
  {
    ruta: '/categorias',
    texto: 'Categorías',
    grupo: 'Catálogo',
    icono: ICONOS.categorias,
    roles: [Rol.INVENTARIO],
  },
  {
    ruta: '/inventario',
    texto: 'Inventario',
    grupo: 'Almacén',
    icono: ICONOS.inventario,
    roles: [Rol.INVENTARIO],
  },
  {
    ruta: '/usuarios',
    texto: 'Usuarios',
    grupo: 'Administración',
    icono: ICONOS.usuarios,
    roles: [Rol.ADMINISTRADOR],
  },
];

/** Estructura general estilo ERP: menú lateral por módulos, barra superior y contenido. */
@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly usuario = this.sesion.usuario;
  /** En pantallas chicas el menú lateral se abre como panel deslizable. */
  protected readonly menuAbierto = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** El menú solo muestra lo que el rol de la persona puede usar, agrupado por módulo. */
  protected readonly grupos = computed(() => {
    const usuario = this.usuario();
    if (!usuario) return [];
    const visibles = ENLACES.filter((e) => !e.roles || usuario.puedeAccederA(e.roles));
    const grupos: { nombre: string; enlaces: EnlaceMenu[] }[] = [];
    for (const enlace of visibles) {
      const grupo = grupos.find((g) => g.nombre === enlace.grupo);
      if (grupo) grupo.enlaces.push(enlace);
      else grupos.push({ nombre: enlace.grupo, enlaces: [enlace] });
    }
    return grupos;
  });

  /** Módulo y pantalla actuales, para la ruta de navegación de la barra superior. */
  protected readonly seccionActual = computed(() => {
    const ruta = (this.url() ?? '').split('?')[0];
    return ENLACES.find((e) => e.ruta === ruta) ?? null;
  });

  /** Iniciales para el avatar de la barra superior. */
  protected readonly iniciales = computed(() => {
    const nombre = this.usuario()?.nombreCompleto ?? '';
    // Solo letras: ignora símbolos que se hayan colado en el nombre.
    return nombre
      .split(/\s+/)
      .map((parte) => parte.replace(/[^\p{L}]/gu, ''))
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0]!.toUpperCase())
      .join('');
  });

  protected cerrarSesion(): void {
    this.menuAbierto.set(false);
    this.sesion.cerrarSesion();
    void this.router.navigateByUrl('/login');
  }
}
