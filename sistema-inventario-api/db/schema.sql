-- =============================================================================
--  Minimarket Don Lucho — Esquema físico de la base de datos (PostgreSQL 16)
--  Estándar: Guía de implementación para el control de la codificación, sección 2
--    * Tablas en plural, minúsculas y snake_case.
--    * Clave primaria con nombre fijo: id.
--    * Claves foráneas: id_ + tabla padre en singular (id_producto, id_venta).
--    * Estado lógico: columna estado (true = activo, false = inactivo). No se borra.
--    * Auditoría obligatoria: creado_el, actualizado_el y, en tablas de negocio,
--      id_usuario (usuario que registró la fila).
--    * Restricciones con nombre: pk_, fk_, uq_, ck_; índices: ix_; triggers: trg_.
--
--  ADVERTENCIA: este script BORRA las tablas. Úsalo solo en una base vacía o de
--  pruebas, nunca sobre una base con datos reales.
-- =============================================================================

DROP TABLE IF EXISTS movimientos_inventario, detalles_ventas, ventas, productos, categorias, usuarios CASCADE;
DROP FUNCTION IF EXISTS fn_actualizar_fecha() CASCADE;

-- Mantiene actualizado_el al día en cada UPDATE, sin depender del código.
CREATE FUNCTION fn_actualizar_fecha() RETURNS trigger AS $$
BEGIN
  NEW.actualizado_el := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- usuarios: cuentas que operan el sistema (RBAC por la columna rol).
-- id_usuario = administrador que creó la cuenta (NULL para el primer administrador).
-- -----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id              integer GENERATED ALWAYS AS IDENTITY,
  nombre_usuario  varchar(30)  NOT NULL,
  nombre_completo varchar(120) NOT NULL,
  rol             varchar(15)  NOT NULL,
  clave_hash      varchar(255) NOT NULL,
  estado          boolean      NOT NULL DEFAULT true,
  creado_el       timestamptz  NOT NULL DEFAULT now(),
  actualizado_el  timestamptz  NOT NULL DEFAULT now(),
  id_usuario      integer,
  CONSTRAINT pk_usuarios PRIMARY KEY (id),
  CONSTRAINT uq_usuarios_nombre_usuario UNIQUE (nombre_usuario),
  CONSTRAINT ck_usuarios_rol CHECK (rol IN ('ADMINISTRADOR', 'VENTAS', 'INVENTARIO')),
  CONSTRAINT fk_usuarios_usuarios FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
);

-- -----------------------------------------------------------------------------
-- categorias: agrupación comercial de los productos (Bebidas, Abarrotes, ...).
-- -----------------------------------------------------------------------------
CREATE TABLE categorias (
  id             integer GENERATED ALWAYS AS IDENTITY,
  nombre         varchar(60)  NOT NULL,
  descripcion    varchar(200),
  estado         boolean      NOT NULL DEFAULT true,
  creado_el      timestamptz  NOT NULL DEFAULT now(),
  actualizado_el timestamptz  NOT NULL DEFAULT now(),
  id_usuario     integer      NOT NULL,
  CONSTRAINT pk_categorias PRIMARY KEY (id),
  CONSTRAINT fk_categorias_usuarios FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
);
-- El nombre es único sin distinguir mayúsculas ("Bebidas" = "bebidas").
CREATE UNIQUE INDEX uq_categorias_nombre ON categorias (lower(nombre));

-- -----------------------------------------------------------------------------
-- productos: catálogo con su stock actual. El stock solo cambia mediante
-- movimientos de inventario.
-- -----------------------------------------------------------------------------
CREATE TABLE productos (
  id             integer GENERATED ALWAYS AS IDENTITY,
  codigo         varchar(30)   NOT NULL,
  nombre         varchar(120)  NOT NULL,
  precio         numeric(10,2) NOT NULL,
  stock          integer       NOT NULL DEFAULT 0,
  stock_minimo   integer       NOT NULL DEFAULT 0,
  estado         boolean       NOT NULL DEFAULT true,
  id_categoria   integer,
  creado_el      timestamptz   NOT NULL DEFAULT now(),
  actualizado_el timestamptz   NOT NULL DEFAULT now(),
  id_usuario     integer       NOT NULL,
  CONSTRAINT pk_productos PRIMARY KEY (id),
  CONSTRAINT uq_productos_codigo UNIQUE (codigo),
  CONSTRAINT ck_productos_precio CHECK (precio >= 0),
  CONSTRAINT ck_productos_stock CHECK (stock >= 0),
  CONSTRAINT ck_productos_stock_minimo CHECK (stock_minimo >= 0),
  CONSTRAINT fk_productos_categorias FOREIGN KEY (id_categoria) REFERENCES categorias (id),
  CONSTRAINT fk_productos_usuarios FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
);

-- -----------------------------------------------------------------------------
-- ventas: cabecera de cada venta. id_usuario = vendedor que la registró.
-- -----------------------------------------------------------------------------
CREATE TABLE ventas (
  id             integer GENERATED ALWAYS AS IDENTITY,
  fecha          timestamptz   NOT NULL DEFAULT now(),
  total          numeric(12,2) NOT NULL DEFAULT 0,
  creado_el      timestamptz   NOT NULL DEFAULT now(),
  actualizado_el timestamptz   NOT NULL DEFAULT now(),
  id_usuario     integer       NOT NULL,
  CONSTRAINT pk_ventas PRIMARY KEY (id),
  CONSTRAINT ck_ventas_total CHECK (total >= 0),
  CONSTRAINT fk_ventas_usuarios FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
);

-- -----------------------------------------------------------------------------
-- detalles_ventas: líneas de una venta (composición). precio_vendido congela el
-- precio del momento. Hereda el usuario de su venta, por eso no repite id_usuario.
-- -----------------------------------------------------------------------------
CREATE TABLE detalles_ventas (
  id             integer GENERATED ALWAYS AS IDENTITY,
  id_venta       integer       NOT NULL,
  id_producto    integer       NOT NULL,
  cantidad       integer       NOT NULL,
  precio_vendido numeric(10,2) NOT NULL,
  creado_el      timestamptz   NOT NULL DEFAULT now(),
  actualizado_el timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT pk_detalles_ventas PRIMARY KEY (id),
  CONSTRAINT uq_detalles_ventas_venta_producto UNIQUE (id_venta, id_producto),
  CONSTRAINT ck_detalles_ventas_cantidad CHECK (cantidad > 0),
  CONSTRAINT ck_detalles_ventas_precio_vendido CHECK (precio_vendido >= 0),
  CONSTRAINT fk_detalles_ventas_ventas FOREIGN KEY (id_venta) REFERENCES ventas (id),
  CONSTRAINT fk_detalles_ventas_productos FOREIGN KEY (id_producto) REFERENCES productos (id)
);

-- -----------------------------------------------------------------------------
-- movimientos_inventario: historial inmutable de entradas y salidas de stock.
-- Una ENTRADA nunca tiene venta; una SALIDA siempre pertenece a una venta.
-- -----------------------------------------------------------------------------
CREATE TABLE movimientos_inventario (
  id             integer GENERATED ALWAYS AS IDENTITY,
  id_producto    integer     NOT NULL,
  tipo           varchar(10) NOT NULL,
  cantidad       integer     NOT NULL,
  fecha          timestamptz NOT NULL DEFAULT now(),
  id_venta       integer,
  creado_el      timestamptz NOT NULL DEFAULT now(),
  actualizado_el timestamptz NOT NULL DEFAULT now(),
  id_usuario     integer     NOT NULL,
  CONSTRAINT pk_movimientos_inventario PRIMARY KEY (id),
  CONSTRAINT ck_movimientos_inventario_tipo CHECK (tipo IN ('ENTRADA', 'SALIDA')),
  CONSTRAINT ck_movimientos_inventario_cantidad CHECK (cantidad > 0),
  CONSTRAINT ck_movimientos_inventario_venta CHECK (
    (tipo = 'ENTRADA' AND id_venta IS NULL) OR (tipo = 'SALIDA' AND id_venta IS NOT NULL)
  ),
  CONSTRAINT fk_movimientos_inventario_productos FOREIGN KEY (id_producto) REFERENCES productos (id),
  CONSTRAINT fk_movimientos_inventario_ventas FOREIGN KEY (id_venta) REFERENCES ventas (id),
  CONSTRAINT fk_movimientos_inventario_usuarios FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
);

-- Índices para las claves foráneas y los filtros por fecha más usados.
CREATE INDEX ix_productos_id_categoria ON productos (id_categoria);
CREATE INDEX ix_ventas_fecha ON ventas (fecha);
CREATE INDEX ix_detalles_ventas_id_producto ON detalles_ventas (id_producto);
CREATE INDEX ix_movimientos_inventario_id_producto ON movimientos_inventario (id_producto);
CREATE INDEX ix_movimientos_inventario_fecha ON movimientos_inventario (fecha);

-- actualizado_el automático en todas las tablas.
CREATE TRIGGER trg_usuarios_actualizado_el BEFORE UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
CREATE TRIGGER trg_categorias_actualizado_el BEFORE UPDATE ON categorias
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
CREATE TRIGGER trg_productos_actualizado_el BEFORE UPDATE ON productos
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
CREATE TRIGGER trg_ventas_actualizado_el BEFORE UPDATE ON ventas
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
CREATE TRIGGER trg_detalles_ventas_actualizado_el BEFORE UPDATE ON detalles_ventas
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
CREATE TRIGGER trg_movimientos_inventario_actualizado_el BEFORE UPDATE ON movimientos_inventario
  FOR EACH ROW EXECUTE FUNCTION fn_actualizar_fecha();
