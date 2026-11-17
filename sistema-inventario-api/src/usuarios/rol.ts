/** Roles del control de acceso (RBAC). El administrador tiene acceso a todo. */
export const Rol = {
  ADMINISTRADOR: 'ADMINISTRADOR',
  VENTAS: 'VENTAS',
  INVENTARIO: 'INVENTARIO',
} as const;

export type Rol = (typeof Rol)[keyof typeof Rol];

/** Lista de roles válidos, para validaciones. */
export const ROLES: readonly Rol[] = Object.values(Rol);
