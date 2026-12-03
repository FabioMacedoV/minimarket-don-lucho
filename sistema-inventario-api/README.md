# API — Minimarket Don Lucho (NestJS)

API REST del sistema de ventas e inventario. Arquitectura en capas por módulo:
`controller` (HTTP y validación) → `service` (reglas de negocio) → `repository` (SQL parametrizado
con `pg`) y entidades orientadas a objetos. Prefijo de rutas: `/api`. Mapa completo de endpoints en
[`../docs/api-endpoints.md`](../docs/api-endpoints.md).

## Requisitos

- Node.js 22 o superior
- PostgreSQL 16 (local con `docker compose up -d` en la raíz, o Neon en la nube)

## Variables de entorno (`.env`, plantilla en `.env.example`)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de PostgreSQL. En Neon termina en `?sslmode=require` |
| `JWT_SECRET` | Sí | Secreto de firma de sesiones, 32 caracteres o más. La API no arranca sin él |
| `JWT_EXPIRA` | No | Duración de la sesión (por defecto `8h`) |
| `PORT` | No | Puerto HTTP (por defecto `3000`) |
| `FRONTEND_URL` | No | Orígenes permitidos para CORS, separados por comas (por defecto `http://localhost:4200`) |

`.env` nunca se sube al repositorio (está en `.gitignore`).

## Instalación

```bash
npm ci
# Base vacía: crear las tablas (¡borra las existentes!)
psql "$DATABASE_URL" -f db/schema.sql
# Primer administrador (usa la base de .env)
npm run crear-admin -- admin "Nombre Apellido" "UnaClaveSegura"
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run start:dev` | Desarrollo con recarga automática |
| `npm run build` y `npm run start:prod` | Compilar y ejecutar en producción |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run test:e2e` | Pruebas de extremo a extremo contra `bodega_test` (puerto 5433) |
| `npm run lint` / `npm run format` | Análisis estático (oxlint) / formato (Prettier) |
| `npm run crear-admin -- <usuario> "<nombre>" <clave>` | Crea un administrador |

## Seguridad

Contraseñas con Argon2id, JWT con control de acceso por roles (ADMINISTRADOR, VENTAS, INVENTARIO),
cabeceras con helmet, CORS restringido, SQL siempre parametrizado y errores internos ocultos al
cliente (solo van al log del servidor).
