# Sistema de Inventario y Ventas

Monorepo informal (sin git en la raíz; cada proyecto tiene su propio repositorio git) con dos proyectos hermanos:

- `sistema-inventario-api/` — Backend NestJS 12 + PostgreSQL (`pg` directo, sin ORM).
- `sistema-inventario-web/` — Frontend Angular 22 (standalone, signals, SSR) + Tailwind 4.

Negocio: **Minimarket Don Lucho** (antes "Bodega"). Repositorio único (monorepo git en la raíz, ramas `main`/`develop`/`feature/*`, commits semánticos). Implementado y probado: productos, **categorías**, inventario, ventas, login con roles. Pendiente: despliegue gratuito (Neon + Render). Actualizar este archivo cuando se definan nuevas convenciones.

## Idioma y nomenclatura

- Dominio en **español**: clases `Producto`, `Venta`, `DetalleVenta`, `MovimientoInventario`; tablas en plural (`productos`, `ventas`, `detalles_ventas`, `movimientos_inventario`, `usuarios`); archivos como `crear-venta.dto.ts`.
- **Estándar de BD (guía del curso, sección 2):** tablas en plural snake_case; PK `id`; FK `id_` + tabla padre en singular (`id_producto`, `id_venta`, `id_usuario`); estado lógico en columna `estado` (en TS/JSON se sigue llamando `activo`); auditoría obligatoria `creado_el`, `actualizado_el` (trigger `fn_actualizar_fecha`) e `id_usuario` (quién registró) en tablas de negocio; restricciones con nombre `pk_`, `fk_`, `uq_`, `ck_`, índices `ix_`, triggers `trg_`. Los usuarios **no se borran** (las FK de auditoría lo impiden): se desactivan.
- Archivos en `kebab-case`; clases en `PascalCase`; columnas SQL en `snake_case`.
- Mensajes de error y respuestas al usuario en español.

---

## Backend: `sistema-inventario-api`

### Comandos
```
npm run start:dev     # desarrollo con watch (puerto 3000 por defecto)
npm run build         # nest build
npm run lint          # oxlint --type-aware (NO eslint)
npm run format        # prettier
npm test              # vitest run (unitarios: **/*.spec.ts)
npm run test:e2e      # vitest con vitest.config.e2e.ts (test/*.e2e-spec.ts)
npm run crear-admin -- <usuario> "<nombre completo>" <contraseña>   # primer administrador
```

### Stack y configuración
- **ESM** (`"type": "module"`, `module: nodenext`): los imports relativos **deben terminar en `.js`** (ej. `import { AppModule } from './app.module.js'`).
- Tests con **Vitest** (no Jest), `globals: true`. Lint con **oxlint** (`no-floating-promises: error`).
- Prettier: `singleQuote`, `trailingComma: all`.
- TypeScript `strict`, `strictPropertyInitialization: false`, decoradores + `emitDecoratorMetadata`.
- Variables de entorno (`.env`, plantilla en `.env.example`): `DATABASE_URL` (postgres), `PORT` (def. 3000), `FRONTEND_URL` (def. `http://localhost:4200`; lista separada por comas de orígenes CORS), `JWT_SECRET` (**obligatorio**, ≥32 caracteres; la API no arranca sin él), `JWT_EXPIRA` (def. `8h`). No commitear `.env`.

### Arquitectura
Módulo por feature: `categorias/`, `productos/`, `inventario/`, `ventas/`, cada uno con `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, entidad (`producto.ts`, `venta.ts`, `detalle-venta.ts`, `movimiento-inventario.ts`) y `dto/`.

- **Controller** → solo HTTP/validación; **Service** → reglas de negocio; **Repository** → SQL puro con `pg`.
- `database/database.module.ts`: módulo `@Global` que provee el `pg.Pool` con el token `PG_POOL` (inyectar con `@Inject(PG_POOL)`).
- `database/transaccion.ts`: `enTransaccion(pool, trabajo)` (BEGIN/COMMIT/ROLLBACK). Los repositorios aceptan `Consultable` (`Pool | PoolClient`) para participar en una transacción. **Toda venta** (venta + detalle + descuento de stock + movimiento SALIDA) debe ir en una sola transacción.
- `common/regla-negocio.error.ts` (`ReglaNegocioError`) + `regla-negocio.filter.ts`: errores de regla de negocio (ej. stock insuficiente) se lanzan desde el service y el filtro global los traduce a respuesta HTTP.
- `AppModule` importa `ConfigModule` (global; carga `.env`, o `.env.test` si `NODE_ENV=test`), `DatabaseModule` y los módulos de feature, y registra globalmente `ValidationPipe({ whitelist: true, transform: true })` y el filtro. Los DTOs usan `class-validator` / `class-transformer` y viven en `dto/x.dto.ts`.
- Todas las rutas llevan el prefijo `/api` (ej. `http://localhost:3000/api/productos`).
- `configurarApp`: quita `X-Powered-By`, registra cada petición (`common/registro-peticiones.middleware.ts`: método, ruta sin query, estado y ms; nunca cuerpos ni cabeceras; silencioso con `NODE_ENV=test`) y CORS solo para `origenesPermitidos()`. `main.ts` activa `enableShutdownHooks` y `DatabaseModule` cierra el pool al apagar.
- `ReglaNegocioFilter`: `ReglaNegocioError` → 422 `{ statusCode, message }`; `HttpException` se respeta; cualquier otro error → 500 genérico (se registra en log).

### Dominio orientado a objetos
- Las entidades (`producto.ts`, luego `venta.ts`, etc.) son **clases con estado privado y reglas propias** (encapsulación): validan en el constructor y exponen operaciones (`Producto.aumentarStock/descontarStock/tieneStockBajo/desactivar`), no setters libres. Lanzan `ReglaNegocioError`. `desdeFila()` reconstruye desde una fila `pg`; `toJSON()` define la respuesta de la API.
- El dinero dentro de las entidades va en **céntimos enteros** (`precioCentimos`); hacia fuera se expone como texto `"2.00"`.
- El service orquesta; el repository solo hace SQL y devuelve entidades. El stock **solo** cambia por movimientos de inventario (el `UPDATE` de productos no lo toca).
- Pruebas: unitarias junto al código (`*.spec.ts`, repositorio falso en memoria) y e2e en `test/*.e2e-spec.ts` contra `bodega_test` (puerto 5433, requiere `docker compose up -d`). Los e2e hacen `TRUNCATE` y se niegan a correr si la base no es `bodega_test`; corren en serie.

### Inventario
- `MovimientoInventario` (entidad): una ENTRADA nunca tiene `venta_id`; una SALIDA siempre lo tiene. Se crea con `MovimientoInventario.entrada(...)` / `.salida(...)`.
- Toda operación que cambia stock: `enTransaccion` → `ProductosRepository.buscarPorIdParaActualizar` (`SELECT ... FOR UPDATE`, serializa operaciones concurrentes sobre el mismo producto) → método de la entidad (`aumentarStock`/`descontarStock`) → `guardarStock` + `InventarioRepository.registrar`. La venta (paso 4) debe usar este mismo patrón.
- Rutas: `POST /api/inventario/entradas` `{ productoId, cantidad }` (la carga inicial es una entrada de apertura, sin tipo especial) y `GET /api/inventario/movimientos?productoId&tipo&desde&hasta&limite`.
- Los filtros de fecha `AAAA-MM-DD` son **días locales de `America/Lima`** (`common/zona-horaria.ts`), inclusive; reutilizar para el filtro de ventas por fecha.

### Ventas
- `Venta` **compone** `DetalleVenta`. `Venta.agregarProducto(producto, cantidad)` valida (activo, sin repetir producto, cantidad entera > 0, total máximo), descuenta el stock del `Producto` en memoria y congela el precio vigente en el detalle. `Venta.movimientosDeSalida()` genera las SALIDA (requiere venta ya guardada).
- `VentasService.registrar`, todo dentro de `enTransaccion`: bloquea productos con `FOR UPDATE` **en orden de id** (evita deadlocks entre ventas con los mismos productos en distinto orden) → arma la `Venta` → `VentasRepository.crear` (venta + detalles) → `guardarStock` → `InventarioRepository.registrar` por cada SALIDA. Si un producto se repite en el pedido, se suman sus cantidades.
- El cliente **nunca envía precio**: se usa el del catálogo (`whitelist` descarta cualquier `precio`).
- Rutas: `POST /api/ventas` `{ items: [{ productoId, cantidad }] }` (1–100 líneas, cantidad 1–100000), `GET /api/ventas/:id`, `GET /api/ventas?desde&hasta&limite` → `{ ventas, cantidadVentas, totalVendido }` (el resumen cubre todo el filtro, aunque `limite` recorte la lista).
- Helpers compartidos: `common/dinero.ts` (céntimos), `common/rango-fechas.ts` (`RangoFechasQuery`, `validarRangoFechas`), `database/filtro-por-dia.ts` (SQL por día local de Lima).

### Autenticación y roles
- Tabla `usuarios` (`nombre_usuario` único, `rol`, `clave_hash`, `estado`, `id_usuario` = admin que la creó, NULL para el primero). Roles: `ADMINISTRADOR`, `VENTAS`, `INVENTARIO` (`usuarios/rol.ts`).
- `Usuario` (entidad POO, `usuarios/usuario.ts`): valida en el constructor, `puedeAccederA(roles)` (el administrador accede a todo), `toJSON()` **nunca** expone el hash. Contraseñas con **Argon2id** (`HasheadorClave`, paquete `argon2`, parámetros OWASP m=19456 t=2 p=1); 8–128 caracteres. Cabeceras de seguridad con `helmet` en `configurarApp`.
- `AccesoGuard` es **global** (`APP_GUARD` en `AuthModule`): toda ruta exige token JWT (`Authorization: Bearer`), salvo las marcadas `@Publico()`. `@Roles(Rol.X)` restringe por rol (en método o clase); sin `@Roles`, basta con tener sesión. El guard consulta al usuario en la BD en cada petición: una cuenta desactivada pierde acceso al instante. El token solo lleva `sub` (id).
- Permisos: **categorías** y **productos** GET → cualquier sesión, escritura → INVENTARIO; **inventario** → INVENTARIO; **ventas** → VENTAS; **usuarios** → solo ADMINISTRADOR. Toda ruta nueva debe decidir su rol.
- `POST /api/auth/login` `{ usuario, clave }` → `{ token, usuario }` (mismo mensaje para usuario inexistente, clave mala o cuenta inactiva; 5 fallos por usuario → 429 durante 15 min, en memoria). `GET /api/auth/yo`. Gestión (solo admin): `POST/GET /api/usuarios`, `PATCH /api/usuarios/:id/desactivar|activar|clave`; nadie puede desactivar su propia cuenta.
- Primer administrador: `npm run crear-admin -- usuario "Nombre" clave` (usa `node --env-file=.env`, es decir, la base del `.env`).
- e2e: `test/sesion.ts` (`tokenDe(app, rol)` reutiliza el usuario si existe —no lo borra— y le restablece la clave; `conSesion(servidor, token)`); los e2e existentes usan un token de administrador. La tabla `usuarios` no se trunca entre pruebas.
- Auditoría: los controllers obtienen el usuario con `@UsuarioActual()` y los services reciben `idUsuario` (`ProductosService.crear`, `InventarioService.registrarEntrada`, `VentasService.registrar`, `UsuariosService.crear`); los repositorios lo guardan en `id_usuario`.

### Base de datos (`db/schema.sql`)
PostgreSQL. Tablas: `usuarios`, `productos` (codigo único, precio, stock, stock_minimo, estado), `ventas` (fecha, total, id_usuario = vendedor), `detalles_ventas` (precio_vendido = precio congelado al vender), `movimientos_inventario` (tipo `ENTRADA`/`SALIDA`, id_venta solo en SALIDA — lo exige también un CHECK). IDs `GENERATED ALWAYS AS IDENTITY`; CHECKs impiden stock/precio negativos. Diccionario de datos en `docs/base-de-datos.md`. Nota: el script hace `DROP TABLE ... CASCADE` — **nunca ejecutarlo contra datos reales**.
Dinero: `numeric` en BD; `pg` lo devuelve como **string** → convertir/manejar con cuidado, no usar floats para cálculos monetarios.

### Reglas de negocio previstas
- Venta: validar stock suficiente, guardar `precio_vendido`, calcular `total`, descontar stock, registrar movimiento `SALIDA` ligado a `venta_id`.
- Entrada de inventario: suma stock y registra movimiento `ENTRADA`.
- Productos se desactivan (`activo = false`), no se borran.
- Alerta cuando `stock <= stock_minimo`.

---

## Frontend: `sistema-inventario-web`

### Comandos
```
npm start             # ng serve (http://localhost:4200)
npm run build         # ng build
npm test              # ng test (Vitest + jsdom)
npm run serve:ssr:sistema-inventario-web   # servir build SSR
```

### Stack y configuración
- Angular 22 **standalone** (sin NgModules), **signals**, `provideRouter`, `provideClientHydration`, **SSR** con `@angular/ssr` + Express; rutas de servidor en `app.routes.server.ts` (hoy `Client` para `**`, porque las pantallas dependen de la API).
- **Tailwind CSS 4** vía PostCSS (`.postcssrc.json`); estilos globales en `src/styles.css`.
- Prettier: `printWidth: 100`, `singleQuote`, parser `angular` para HTML. `.editorconfig`: 2 espacios, UTF-8.
- Selector de componentes con prefijo `app-`. Archivos de componente: `x.ts`, `x.html`, `x.css`, `x.spec.ts` (sin sufijo `.component`).

### Convenciones a seguir
- Usar `inject()` en vez de constructor; `signal`/`computed` para estado; control flow `@if`/`@for` en plantillas.
- Acceso a la API vía servicios con `HttpClient`; URL base de la API en un solo lugar: `src/environments/environment.ts` (**producción**, la API de Render) y `environment.development.ts` (`http://localhost:3000/api`, lo usa `ng serve` vía `fileReplacements`). `provideHttpClient(withFetch())` ya está configurado.
- Organizar por feature (`productos`, `inventario`, `ventas`) con rutas lazy (`loadComponent`/`loadChildren`).
- Cuidado con SSR: no usar `window`/`localStorage` directamente sin guardas (`isPlatformBrowser`).

### Estructura del frontend (implementada)
- Por feature, componentes de página sin sufijo `.component` y con clase `...Pagina`: `inicio/` (`InicioPagina`: ventas de hoy + productos por reponer), `productos/` (catálogo, alta/edición, activar/desactivar), `inventario/` (entradas e historial de movimientos), `ventas/nueva-venta` (carrito con total preliminar) y `ventas/ventas` (historial por fecha con detalle). Rutas lazy en `app.routes.ts`.
- **POO también en el frontend:** modelos como clases con comportamiento (`Producto.tieneStockBajo/hayStockPara`, `MovimientoInventario.efectoEnStock`, `Venta`, `DetalleVenta`, `ListadoVentas`; todos con `desdeApi()`), y `Carrito` (`ventas/carrito.ts`) que encapsula la venta en preparación (signals internos; lanza `CarritoError`; `aSolicitud()` envía solo `productoId` y `cantidad`). Los servicios (`*.service.ts`) devuelven `Observable` de esas clases.
- **Login (frontend):** `auth/` con `Rol`/`Usuario` (modelo POO, `puedeAccederA`), `SesionService` (signal `usuario`, token en `localStorage` con guardas SSR, `puede(...roles)`, `restaurar()` vía `/auth/yo`), `autenticacionInterceptor` (token solo a `environment.apiUrl`; un 401 fuera de `/auth/` cierra sesión y va a `/login?motivo=expirada`), guardas `autenticadoGuard`/`invitadoGuard`/`rolGuard(...)` y `LoginPagina` (solo acepta `volverA` internos). `app.routes.ts`: `/login` público y el resto bajo `autenticadoGuard`; cada ruta restringida lleva `rolGuard`. El menú (`app.ts`) y los botones (`puedeModificar` en productos, tarjetas de inicio) se ocultan según el rol, pero la seguridad real la impone la API. Pantalla `usuarios/` solo para el administrador.
- Pruebas con sesión: `abrirSesionComo(Rol.X)` (en `testing/muestras.ts`) antes de crear el componente; `usuarioApi()` da la forma real de la API.
- `core/`: `dinero.ts` (céntimos, nunca floats), `fechas.ts` (día y hora de `America/Lima`, igual que la API), `errores.ts` (`mensajeDeError` convierte la respuesta de la API en texto en español).
- Estilos: Tailwind 4 + clases compartidas en `src/styles.css` (`.tarjeta`, `.btn-primario`, `.campo`, `.tabla`, `.insignia-*`, `.aviso-*`). No usar `@apply` con otras clases propias.
- Los valores de formularios reactivos **no son signals**: no meterlos en `computed()`; usar métodos o `toSignal`.
- Pruebas (`ng test`): servicios con `HttpTestingController`, componentes con `provideHttpClientTesting` y `flush` síncrono; datos de ejemplo con la forma real de la API en `src/testing/muestras.ts` (si cambia un DTO del backend, actualizar ese archivo).
- Arranque local: `docker compose up -d` (raíz) → `npm run start:dev` (api) → `npm start` (web, http://localhost:4200).

---

## Cómo trabajar aquí
- Ejecutar comandos dentro de la carpeta del proyecto correspondiente (cada uno tiene su propio `package.json`).
- Mantener el contrato API ↔ frontend alineado: al cambiar un DTO del backend, actualizar el modelo/servicio del frontend.
- No añadir dependencias nuevas sin necesidad; preferir lo que ya está en el stack.
- Escribir tests (`*.spec.ts`) junto al código para lógica de negocio (sobre todo ventas e inventario).

### Categorías
- `Categoria` (entidad POO, `categorias/categoria.ts`): nombre 1–60 (único sin distinguir mayúsculas, índice `uq_categorias_nombre` sobre `lower(nombre)`), descripción opcional ≤200 (vacía → `null`), se desactiva, no se borra.
- `CategoriasService.obtenerAsignable(id)` exige que exista y esté activa (lanza `ReglaNegocioError`); `ProductosService` la usa al crear/editar. `ProductosModule` importa `CategoriasModule`.
- Producto: `id_categoria` opcional; el JSON del producto incluye `idCategoria` y `categoria` (nombre, vía `LEFT JOIN`). En el PATCH, `idCategoria: null` la quita. Por el LEFT JOIN, el bloqueo es `FOR UPDATE OF p`.
- Rutas: `GET /api/categorias?incluirInactivas=true`, `GET /api/categorias/:id`, `POST`, `PATCH /:id`, `PATCH /:id/desactivar|activar`. `GET /api/productos?idCategoria=`.
- Web: pantalla `categorias/` (rol INVENTARIO); en productos, columna y filtro por categoría (en pantalla) y `<select>` en el formulario que pide las categorías activas al abrirse por primera vez.

### Código de producto (código de barras / interno)
- El código es el **código de barras del empaque** (lo escribe un lector USB, que actúa como teclado y envía Enter) o uno **interno** para productos sin código de barras.
- `common/codigo-barras.ts` (API) y `core/codigo-barras.ts` (web): si el código tiene forma GTIN (solo dígitos, 8/12/13/14) se exige dígito verificador GS1 válido. Caracteres permitidos: letras, números, `.`, `-`, `_`. La entidad `Producto` lo guarda en mayúsculas.
- `POST /api/productos` sin `codigo` (o vacío) → `ProductosService` genera `PREFIJO-NNN` con las 3 primeras letras de la categoría sin tildes (`BEB-007`, `LAC-001`) o `INT-NNN` sin categoría; correlativo = máximo usado + 1 (`ProductosRepository.siguienteNumeroInterno`); si choca (`CodigoDuplicadoError`), reintenta hasta 3 veces.
- Web, formulario de producto: campo «Código de barras» opcional; Enter en ese campo pasa al nombre (no envía el formulario).
- Web, Nueva venta (modo caja): el buscador tiene el foco; Enter agrega el producto cuyo código coincide exactamente (o el único resultado) y limpia el campo; escanear de nuevo suma 1.
- `db/datos-prueba.sql`: 8 productos con EAN-13 ficticios válidos (`7751234000016`…`7751234000085`) para demostrar el lector.

### Reportes e inicio con gráficos
- API `reportes/` (solo lectura, rol VENTAS): `GET /api/reportes/ventas?dias=14` (7–90) → `{ dias, desde, hasta, hoy, ayer, cantidadVentas, totalVendido, ticketPromedio, porDia[], porHora[], productosMasVendidos[] (top 5 por unidades), porCategoria[] ('Sin categoría' incluida) }`. La agregación la hace PostgreSQL por día local de Lima (`generate_series` rellena los días sin ventas); el servicio suma en céntimos.
- Identidad visual: logo del cartel en `public/logo.png` (recorte circular con fondo transparente), `favicon.png` (64 px) e `icono-192.png`. Paleta del cartel en `styles.css`: `marca-*` (azul #1e5279 = marca-700), `oro-*` (dorado #eebe62 = oro-300, acentos, foco y etiquetas tipo góndola), `crema` (#f7edd4, panel de marca del login) y `salvia-*` (estado «en orden»).
- Web `inicio/`: `ResumenVentas` (modelo POO con `barrasPorDia/Productos/Categorias/PorHora`, `variacionVsAyer`), `ReportesService`, y gráficos sin librerías en `inicio/graficos/`: `app-grafico-columnas` (columnas HTML/CSS, una serie, hover/foco con detalle, «Ver como tabla») y `app-grafico-barras-horizontales` (ranking con valores rotulados). Colores: `marca-400` las barras, `marca-800` la destacada (hoy / hora pico), `marca-600` las horizontales.
