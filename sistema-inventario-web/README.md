# Web — Minimarket Don Lucho (Angular)

Interfaz interna tipo ERP: inicio con indicadores y gráficos, venta con lector de código de barras,
productos, categorías, inventario, historial de ventas y usuarios. Consume la API NestJS.

## Requisitos

- Node.js 22 o superior
- La API en ejecución (local en `http://localhost:3000/api`)

## Configuración de la API

| Archivo | Uso |
|---|---|
| `src/environments/environment.development.ts` | `ng serve` (desarrollo): `http://localhost:3000/api` |
| `src/environments/environment.ts` | `ng build` (producción): URL de la API desplegada en Render |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala dependencias |
| `npm start` | Desarrollo en `http://localhost:4200` |
| `npm run build` | Compila para producción en `dist/sistema-inventario-web/browser` |
| `npm test` | Pruebas unitarias y de componentes (Vitest) |

## Estructura

`src/app/<funcionalidad>/` con su modelo (clase con `desdeApi()`), servicio HTTP y página
(`.ts`, `.html`, `.css`, `.spec.ts`). Piezas compartidas en `src/app/core/` (dinero, fechas,
errores, paginación, código de barras). Estilos y paleta de marca en `src/styles.css`.
