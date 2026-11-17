/** Los mismos roles que reconoce la API. */
export const Rol = {
  ADMINISTRADOR: 'ADMINISTRADOR',
  VENTAS: 'VENTAS',
  INVENTARIO: 'INVENTARIO',
} as const;

export type Rol = (typeof Rol)[keyof typeof Rol];

export const ROLES: readonly Rol[] = Object.values(Rol);

export const ETIQUETAS_ROL: Readonly<Record<Rol, string>> = {
  ADMINISTRADOR: 'Administrador',
  VENTAS: 'Ventas',
  INVENTARIO: 'Inventario',
};
