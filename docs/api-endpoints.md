# Mapa de endpoints de la API — Minimarket Don Lucho

Base: `https://<api>/api` (local: `http://localhost:3000/api`). Todas las respuestas son JSON.
Toda ruta exige `Authorization: Bearer <token>` salvo las marcadas como **pública**.
El rol ADMINISTRADOR puede usar todas las rutas.

## Códigos de respuesta comunes

| Código | Significado |
|---|---|
| 200 / 201 | Correcto / creado |
| 400 | Datos inválidos (validación del DTO): `message` es una lista de textos en español |
| 401 | Sin sesión, token vencido o cuenta desactivada |
| 403 | El rol no tiene permiso para la ruta |
| 404 | El recurso no existe |
| 422 | Regla de negocio incumplida (stock insuficiente, código duplicado…) |
| 429 | Demasiados intentos de inicio de sesión (bloqueo de 15 min) |
| 500 | Error interno: el detalle solo queda en el log del servidor |

## Autenticación

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| POST | `/auth/login` | **pública** | `{ usuario, clave }` | `{ token, usuario }` |
| GET | `/auth/yo` | cualquier sesión | — | usuario de la sesión |

## Usuarios

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| POST | `/usuarios` | ADMINISTRADOR | `{ nombreUsuario, nombreCompleto, rol, clave }` | usuario creado (sin hash) |
| GET | `/usuarios` | ADMINISTRADOR | — | lista de usuarios |
| PATCH | `/usuarios/:id/desactivar` | ADMINISTRADOR | — | usuario (no puede desactivarse a sí mismo) |
| PATCH | `/usuarios/:id/activar` | ADMINISTRADOR | — | usuario |
| PATCH | `/usuarios/:id/clave` | ADMINISTRADOR | `{ clave }` | usuario |

## Categorías

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| GET | `/categorias` | cualquier sesión | `?incluirInactivas=true` | lista ordenada por nombre |
| GET | `/categorias/:id` | cualquier sesión | — | categoría |
| POST | `/categorias` | INVENTARIO | `{ nombre, descripcion? }` | categoría creada |
| PATCH | `/categorias/:id` | INVENTARIO | `{ nombre?, descripcion? }` (`null` borra la descripción) | categoría |
| PATCH | `/categorias/:id/desactivar` · `/activar` | INVENTARIO | — | categoría |

## Productos

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| GET | `/productos` | cualquier sesión | `?busqueda=&incluirInactivos=true&idCategoria=` | lista con categoría |
| GET | `/productos/stock-bajo` | cualquier sesión | — | activos con stock ≤ mínimo |
| GET | `/productos/:id` | cualquier sesión | — | producto |
| POST | `/productos` | INVENTARIO | `{ codigo?, nombre, precio, stockMinimo?, idCategoria? }` — sin `codigo` se genera uno interno (`BEB-007`); un EAN/UPC se valida por dígito verificador | producto con stock 0 |
| PATCH | `/productos/:id` | INVENTARIO | `{ nombre?, precio?, stockMinimo?, idCategoria? }` (el código y el stock no se editan) | producto |
| PATCH | `/productos/:id/desactivar` · `/activar` | INVENTARIO | — | producto |

## Inventario

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| POST | `/inventario/entradas` | INVENTARIO | `{ productoId, cantidad }` | `{ movimiento, producto }` |
| GET | `/inventario/movimientos` | INVENTARIO | `?productoId=&tipo=ENTRADA\|SALIDA&desde=AAAA-MM-DD&hasta=&limite=` | historial, del más reciente |

## Ventas

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| POST | `/ventas` | VENTAS | `{ items: [{ productoId, cantidad }] }` (1–100 líneas; el precio lo pone el catálogo) | venta con detalle y total |
| GET | `/ventas` | VENTAS | `?desde=&hasta=&limite=` (días de Lima) | `{ ventas, cantidadVentas, totalVendido }` |
| GET | `/ventas/:id` | VENTAS | — | venta con detalle |

## Reportes

| Método | Ruta | Rol | Cuerpo / parámetros | Respuesta |
|---|---|---|---|---|
| GET | `/reportes/ventas` | VENTAS | `?dias=14` (7–90) | `{ hoy, ayer, totalVendido, ticketPromedio, porDia, porHora, productosMasVendidos, porCategoria }` |
