import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Rol } from './auth/rol';
import { SesionService } from './auth/sesion.service';

interface EnlaceMenu {
  ruta: string;
  texto: string;
  /** Sin roles, lo ve cualquier usuario con sesión. */
  roles?: readonly Rol[];
}

const ENLACES: readonly EnlaceMenu[] = [
  { ruta: '/inicio', texto: 'Inicio' },
  { ruta: '/ventas/nueva', texto: 'Nueva venta', roles: [Rol.VENTAS] },
  { ruta: '/ventas', texto: 'Ventas', roles: [Rol.VENTAS] },
  { ruta: '/productos', texto: 'Productos' },
  { ruta: '/categorias', texto: 'Categorías', roles: [Rol.INVENTARIO] },
  { ruta: '/inventario', texto: 'Inventario', roles: [Rol.INVENTARIO] },
  { ruta: '/usuarios', texto: 'Usuarios', roles: [Rol.ADMINISTRADOR] },
];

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

  /** El menú solo muestra lo que el rol de la persona puede usar. */
  protected readonly enlaces = computed(() => {
    const usuario = this.usuario();
    if (!usuario) return [];
    return ENLACES.filter((e) => !e.roles || usuario.puedeAccederA(e.roles));
  });

  protected cerrarSesion(): void {
    this.sesion.cerrarSesion();
    void this.router.navigateByUrl('/login');
  }
}
