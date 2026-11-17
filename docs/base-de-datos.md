# Base de datos — Bodega Don Lucho

PostgreSQL 16. Script: `sistema-inventario-api/db/schema.sql`.

## Diagrama entidad-relación (UML)

```mermaid
erDiagram
    PRODUCTO ||--o{ DETALLE_VENTA : "se vende en"
    PRODUCTO ||--o{ MOVIMIENTO_INVENTARIO : "tiene"
    VENTA ||--|{ DETALLE_VENTA : "contiene"
    VENTA |o--o{ MOVIMIENTO_INVENTARIO : "genera SALIDA"

    PRODUCTO {
        int id PK "identity"
        varchar30 codigo UK "NOT NULL"
        varchar120 nombre "NOT NULL"
        numeric10_2 precio "CHECK >= 0"
        int stock "CHECK >= 0, def 0"
        int stock_minimo "CHECK >= 0, def 0"
        boolean activo "def true"
    }
    VENTA {
        int id PK "identity"
        timestamptz fecha "def now()"
        numeric12_2 total "CHECK >= 0"
    }
    DETALLE_VENTA {
        int id PK "identity"
        int venta_id FK "NOT NULL"
        int producto_id FK "NOT NULL"
        int cantidad "CHECK > 0"
        numeric10_2 precio_vendido "precio congelado, CHECK >= 0"
    }
    MOVIMIENTO_INVENTARIO {
        int id PK "identity"
        int producto_id FK "NOT NULL"
        varchar10 tipo "ENTRADA | SALIDA"
        int cantidad "CHECK > 0"
        timestamptz fecha "def now()"
        int venta_id FK "NULL en ENTRADA"
    }
```

## Reglas que viven en la base

- `codigo` único; precio, stock y stock mínimo no pueden ser negativos.
- `detalle_venta.precio_vendido` guarda el precio del momento de la venta.
- `movimiento_inventario.tipo` solo admite `ENTRADA` o `SALIDA`.
- Una ENTRADA no tiene `venta_id`; una SALIDA siempre lo tiene (esto lo garantiza el dominio, `MovimientoInventario`).
- Los productos no se borran: se desactivan (`activo = false`).

## Despliegue de la base de datos (gratis, con Neon)

1. Crear cuenta en <https://neon.tech> (plan Free, no pide tarjeta) y un proyecto nuevo con base `bodega`.
2. Copiar la cadena de conexión (`postgresql://usuario:clave@ep-xxxx.neon.tech/bodega?sslmode=require`).
3. Cargar el esquema desde tu PC (la base de Neon nace vacía, así que el `DROP TABLE` inicial no borra nada):

```bash
psql "CADENA_DE_NEON" -f sistema-inventario-api/db/schema.sql
```

   Sin `psql` instalado, se puede pegar el contenido de `schema.sql` en el **SQL Editor** de la consola de Neon.
4. Comprobar: `\dt` debe listar `producto`, `venta`, `detalle_venta`, `movimiento_inventario`.
5. Para probar la API local contra Neon, poner esa cadena en `DATABASE_URL` del `.env` de la API.

> **Nunca** volver a ejecutar `schema.sql` sobre la base ya con datos: empieza con `DROP TABLE ... CASCADE`.
