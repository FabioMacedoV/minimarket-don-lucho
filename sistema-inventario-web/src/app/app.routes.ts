import { Routes } from '@angular/router';
import { autenticadoGuard, invitadoGuard, rolGuard } from './auth/guardas';
import { Rol } from './auth/rol';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · Bodega Don Lucho',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./auth/login/login').then((m) => m.LoginPagina),
  },
  {
    // Todo lo demás exige sesión; cada pantalla restringe además por rol.
    path: '',
    canActivate: [autenticadoGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio · Bodega Don Lucho',
        loadComponent: () => import('./inicio/inicio').then((m) => m.InicioPagina),
      },
      {
        path: 'ventas/nueva',
        title: 'Nueva venta · Bodega Don Lucho',
        canActivate: [rolGuard(Rol.VENTAS)],
        loadComponent: () => import('./ventas/nueva-venta').then((m) => m.NuevaVentaPagina),
      },
      {
        path: 'ventas',
        title: 'Ventas · Bodega Don Lucho',
        canActivate: [rolGuard(Rol.VENTAS)],
        loadComponent: () => import('./ventas/ventas').then((m) => m.VentasPagina),
      },
      {
        // El catálogo lo ve cualquier usuario; solo inventario lo modifica.
        path: 'productos',
        title: 'Productos · Bodega Don Lucho',
        loadComponent: () => import('./productos/productos').then((m) => m.ProductosPagina),
      },
      {
        path: 'inventario',
        title: 'Inventario · Bodega Don Lucho',
        canActivate: [rolGuard(Rol.INVENTARIO)],
        loadComponent: () => import('./inventario/inventario').then((m) => m.InventarioPagina),
      },
      {
        path: 'usuarios',
        title: 'Usuarios · Bodega Don Lucho',
        canActivate: [rolGuard(Rol.ADMINISTRADOR)],
        loadComponent: () => import('./usuarios/usuarios').then((m) => m.UsuariosPagina),
      },
    ],
  },
  { path: '**', redirectTo: 'inicio' },
];
