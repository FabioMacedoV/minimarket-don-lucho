/**
 * Configuración de PRODUCCIÓN (la que usa `ng build`).
 * `apiUrl` apunta a la API desplegada en Render; en desarrollo `ng serve` reemplaza este
 * archivo por `environment.development.ts` (ver `fileReplacements` en angular.json).
 */
export const environment = {
  production: true,
  apiUrl: 'https://minimarket-don-lucho-api.onrender.com/api',
};
