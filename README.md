<p align="center"><img src="sistema-inventario-web/public/logo.png" width="160" alt="Logo Minimarket Don Lucho"></p>

# Minimarket Don Lucho — Sistema de ventas y control de inventario

Sistema web interno para registrar ventas (con lector de código de barras), controlar el inventario
con movimientos de entrada y salida, y consultar indicadores de ventas. Proyecto del curso
Lenguajes de Programación — Ingeniería de Sistemas e Informática.

| Capa | Tecnología |
|---|---|
| Interfaz | Angular 22 (TypeScript, signals) + Tailwind CSS 4 — `sistema-inventario-web/` |
| API | NestJS 12 (TypeScript, POO, arquitectura en capas) — `sistema-inventario-api/` |
| Base de datos | PostgreSQL 16 (Neon en la nube, Docker en local) — `sistema-inventario-api/db/` |
| Despliegue | Render: API (Web Service) y web (Static Site) — `render.yaml` |

## Documentación técnica

| Entregable | Dónde |
|---|---|
| Diccionario de datos, nomenclatura y diagrama ER | [`docs/base-de-datos.md`](docs/base-de-datos.md) |
| Mapa de endpoints de la API | [`docs/api-endpoints.md`](docs/api-endpoints.md) |
| Instalación de la API | [`sistema-inventario-api/README.md`](sistema-inventario-api/README.md) |
| Instalación de la web | [`sistema-inventario-web/README.md`](sistema-inventario-web/README.md) |
| Script de la base de datos | [`sistema-inventario-api/db/schema.sql`](sistema-inventario-api/db/schema.sql) |
| Datos de demostración | [`sistema-inventario-api/db/datos-prueba.sql`](sistema-inventario-api/db/datos-prueba.sql) |

## Puesta en marcha local (resumen)

Requisitos: Node.js 22 o superior, Docker Desktop y Git.

```bash
# 1. Base de datos local (PostgreSQL en Docker)
docker compose up -d
docker compose exec -T db psql -U bodega -d bodega < sistema-inventario-api/db/schema.sql

# 2. API
cd sistema-inventario-api
cp .env.example .env            # completar DATABASE_URL y JWT_SECRET
npm ci
npm run crear-admin -- admin "Nombre Apellido" "UnaClaveSegura"
npm run start:dev               # http://localhost:3000/api

# 3. (Opcional) datos de demostración, desde la raíz del proyecto
docker compose exec -T db psql -U bodega -d bodega < sistema-inventario-api/db/datos-prueba.sql

# 4. Web, en otra terminal
cd sistema-inventario-web
npm ci
npm start                       # http://localhost:4200
```

## Pruebas

```bash
cd sistema-inventario-api && npm test && npm run test:e2e   # e2e: requiere el contenedor db_test (puerto 5433)
cd sistema-inventario-web && npm test
```

## Flujo de trabajo (Git)

Ramas `main` (producción) ← `develop` ← `feature/*` / `bugfix/*`, commits semánticos
(`feat:`, `fix:`, `docs:`, `chore:`) y Pull Requests revisados. Detalle en la guía de codificación.
