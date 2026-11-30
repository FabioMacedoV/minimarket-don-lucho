# Base de datos — Minimarket Don Lucho

Motor: **PostgreSQL 16** (relacional, transaccional — equivalente a InnoDB en MySQL).
Nube: **Neon** (PostgreSQL serverless, plan gratuito). Script: `sistema-inventario-api/db/schema.sql`.

## Tabla de nomenclatura

| Elemento | Convención | Ejemplo |
|---|---|---|
| Tablas | Plural, minúsculas, snake_case | `productos`, `detalles_ventas` |
| Clave primaria | Nombre fijo `id`, `integer GENERATED ALWAYS AS IDENTITY` | `id` |
| Clave foránea | `id_` + tabla padre en singular | `id_producto`, `id_venta`, `id_usuario` |
| Columnas | Minúsculas, snake_case, sustantivo descriptivo | `stock_minimo`, `precio_vendido` |
| Estado lógico | `estado boolean` (true = activo, false = inactivo); no se borra | `estado` |
| Fechas de negocio | Sustantivo del evento, `timestamptz` | `fecha` |
| Auditoría | `creado_el`, `actualizado_el` (`timestamptz`), `id_usuario` (quién registró) | `creado_el` |
| Dinero | `numeric(p,2)`, nunca float | `precio numeric(10,2)` |
| Restricción PK | `pk_<tabla>` | `pk_productos` |
| Restricción FK | `fk_<tabla>_<tabla_padre>` | `fk_ventas_usuarios` |
| Restricción UNIQUE | `uq_<tabla>_<columna>` | `uq_productos_codigo` |
| Restricción CHECK | `ck_<tabla>_<columna>` | `ck_productos_stock` |
| Índice | `ix_<tabla>_<columna>` | `ix_ventas_fecha` |
| Trigger / función | `trg_<tabla>_<acción>` / `fn_<acción>` | `trg_ventas_actualizado_el` |

## Diagrama entidad-relación

```mermaid
erDiagram
    USUARIOS ||--o{ USUARIOS : "crea"
    USUARIOS ||--o{ CATEGORIAS : "registra"
    USUARIOS ||--o{ PRODUCTOS : "registra"
    CATEGORIAS |o--o{ PRODUCTOS : "agrupa"
    USUARIOS ||--o{ VENTAS : "vende"
    USUARIOS ||--o{ MOVIMIENTOS_INVENTARIO : "registra"
    PRODUCTOS ||--o{ DETALLES_VENTAS : "se vende en"
    PRODUCTOS ||--o{ MOVIMIENTOS_INVENTARIO : "tiene"
    VENTAS ||--|{ DETALLES_VENTAS : "contiene"
    VENTAS |o--o{ MOVIMIENTOS_INVENTARIO : "genera SALIDA"

    USUARIOS {
        integer id PK
        varchar nombre_usuario UK
        varchar nombre_completo
        varchar rol "ADMINISTRADOR | VENTAS | INVENTARIO"
        varchar clave_hash
        boolean estado
        timestamptz creado_el
        timestamptz actualizado_el
        integer id_usuario FK "NULL = primer admin"
    }
    CATEGORIAS {
        integer id PK
        varchar nombre UK "único sin mayúsculas"
        varchar descripcion
        boolean estado
        timestamptz creado_el
        timestamptz actualizado_el
        integer id_usuario FK
    }
    PRODUCTOS {
        integer id PK
        varchar codigo UK
        varchar nombre
        numeric precio
        integer stock
        integer stock_minimo
        boolean estado
        integer id_categoria FK "opcional"
        timestamptz creado_el
        timestamptz actualizado_el
        integer id_usuario FK
    }
    VENTAS {
        integer id PK
        timestamptz fecha
        numeric total
        timestamptz creado_el
        timestamptz actualizado_el
        integer id_usuario FK "vendedor"
    }
    DETALLES_VENTAS {
        integer id PK
        integer id_venta FK
        integer id_producto FK
        integer cantidad
        numeric precio_vendido "precio congelado"
        timestamptz creado_el
        timestamptz actualizado_el
    }
    MOVIMIENTOS_INVENTARIO {
        integer id PK
        integer id_producto FK
        varchar tipo "ENTRADA | SALIDA"
        integer cantidad
        timestamptz fecha
        integer id_venta FK "solo en SALIDA"
        timestamptz creado_el
        timestamptz actualizado_el
        integer id_usuario FK
    }
```

## Diccionario de datos

### usuarios — cuentas del sistema (control de acceso por roles)
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Identificador |
| nombre_usuario | varchar(30) | No | | UNIQUE | Usuario de acceso (minúsculas) |
| nombre_completo | varchar(120) | No | | | Nombre de la persona |
| rol | varchar(15) | No | | CHECK en (ADMINISTRADOR, VENTAS, INVENTARIO) | Perfil de permisos |
| clave_hash | varchar(255) | No | | | Hash de la contraseña (nunca la contraseña) |
| estado | boolean | No | true | | true = puede entrar |
| creado_el | timestamptz | No | now() | | Auditoría: alta |
| actualizado_el | timestamptz | No | now() | trigger | Auditoría: último cambio |
| id_usuario | integer | Sí | | FK → usuarios.id | Administrador que creó la cuenta |

### categorias — agrupación comercial de productos
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Identificador |
| nombre | varchar(60) | No | | UNIQUE (lower(nombre)) | Nombre visible (Bebidas, Abarrotes…) |
| descripcion | varchar(200) | Sí | | | Texto opcional |
| estado | boolean | No | true | | false = no se asigna a productos nuevos |
| creado_el / actualizado_el | timestamptz | No | now() | trigger | Auditoría |
| id_usuario | integer | No | | FK → usuarios.id | Quién la registró |

### productos — catálogo y stock actual
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Identificador |
| codigo | varchar(30) | No | | UNIQUE | Código del artículo |
| nombre | varchar(120) | No | | | Descripción comercial |
| precio | numeric(10,2) | No | | CHECK ≥ 0 | Precio de venta vigente |
| stock | integer | No | 0 | CHECK ≥ 0 | Unidades disponibles (solo cambia por movimientos) |
| stock_minimo | integer | No | 0 | CHECK ≥ 0 | Umbral de reposición |
| estado | boolean | No | true | | false = desactivado (no se vende) |
| id_categoria | integer | Sí | | FK → categorias.id; ix_productos_id_categoria | Categoría (opcional) |
| creado_el / actualizado_el | timestamptz | No | now() | trigger | Auditoría |
| id_usuario | integer | No | | FK → usuarios.id | Quién registró el producto |

### ventas — cabecera de la venta
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Número de venta |
| fecha | timestamptz | No | now() | ix_ventas_fecha | Momento de la venta |
| total | numeric(12,2) | No | 0 | CHECK ≥ 0 | Suma de los detalles |
| creado_el / actualizado_el | timestamptz | No | now() | trigger | Auditoría |
| id_usuario | integer | No | | FK → usuarios.id | Vendedor |

### detalles_ventas — líneas de la venta (composición)
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Identificador |
| id_venta | integer | No | | FK → ventas.id; UNIQUE (id_venta, id_producto) | Venta a la que pertenece |
| id_producto | integer | No | | FK → productos.id | Producto vendido |
| cantidad | integer | No | | CHECK > 0 | Unidades |
| precio_vendido | numeric(10,2) | No | | CHECK ≥ 0 | Precio congelado al vender |
| creado_el / actualizado_el | timestamptz | No | now() | trigger | Auditoría |

### movimientos_inventario — historial de entradas y salidas
| Columna | Tipo | Nulo | Por defecto | Restricción | Descripción |
|---|---|---|---|---|---|
| id | integer | No | identity | PK | Identificador |
| id_producto | integer | No | | FK → productos.id | Producto afectado |
| tipo | varchar(10) | No | | CHECK en (ENTRADA, SALIDA) | Sentido del movimiento |
| cantidad | integer | No | | CHECK > 0 | Unidades |
| fecha | timestamptz | No | now() | ix | Momento del movimiento |
| id_venta | integer | Sí | | FK → ventas.id; CHECK: NULL en ENTRADA, obligatorio en SALIDA | Venta que originó la salida |
| creado_el / actualizado_el | timestamptz | No | now() | trigger | Auditoría |
| id_usuario | integer | No | | FK → usuarios.id | Quién registró |

## Reglas que garantiza la base

- Códigos de producto y nombres de usuario únicos; precio, stock y stock mínimo no negativos.
- `detalles_ventas.precio_vendido` conserva el precio histórico aunque cambie el catálogo.
- Una ENTRADA no tiene venta; una SALIDA siempre la tiene (`ck_movimientos_inventario_venta`).
- Nada se borra: productos y usuarios se desactivan con `estado = false`; las FK de auditoría
  impiden eliminar usuarios que registraron operaciones.
- `actualizado_el` se actualiza solo (trigger `fn_actualizar_fecha`).

## Crear la base en Neon (gratis)

1. Cuenta en <https://neon.tech> (plan Free, sin tarjeta) y un proyecto nuevo.
2. Copiar la cadena de conexión (`postgresql://usuario:clave@ep-xxxx.neon.tech/neondb?sslmode=require`).
3. Abrir el **SQL Editor** de Neon, pegar `schema.sql` y ejecutarlo (o `psql "CADENA" -f db/schema.sql`).
4. Comprobar que existan `usuarios`, `categorias`, `productos`, `ventas`, `detalles_ventas`, `movimientos_inventario`.
5. Crear el primer administrador: `npm run crear-admin -- admin "Nombre Apellido" "clave-segura"` con
   esa cadena en `DATABASE_URL`.

> **Nunca** ejecutar `schema.sql` sobre una base con datos: empieza con `DROP TABLE ... CASCADE`.
