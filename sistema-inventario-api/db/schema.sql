DROP TABLE IF EXISTS usuario, movimiento_inventario, detalle_venta, venta, producto CASCADE;

CREATE TABLE producto (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo       varchar(30)   NOT NULL UNIQUE,
  nombre       varchar(120)  NOT NULL,
  precio       numeric(10,2) NOT NULL CHECK (precio >= 0),
  stock        integer       NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo integer       NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  activo       boolean       NOT NULL DEFAULT true
);

CREATE TABLE venta (
  id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha timestamptz   NOT NULL DEFAULT now(),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0)
);

CREATE TABLE detalle_venta (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id       integer       NOT NULL REFERENCES venta(id),
  producto_id    integer       NOT NULL REFERENCES producto(id),
  cantidad       integer       NOT NULL CHECK (cantidad > 0),
  precio_vendido numeric(10,2) NOT NULL CHECK (precio_vendido >= 0)
);

CREATE TABLE movimiento_inventario (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id integer     NOT NULL REFERENCES producto(id),
  tipo        varchar(10) NOT NULL CHECK (tipo IN ('ENTRADA','SALIDA')),
  cantidad    integer     NOT NULL CHECK (cantidad > 0),
  fecha       timestamptz NOT NULL DEFAULT now(),
  venta_id    integer     REFERENCES venta(id)
);

CREATE TABLE usuario (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_usuario  varchar(30)  NOT NULL UNIQUE,
  nombre_completo varchar(120) NOT NULL,
  rol             varchar(15)  NOT NULL CHECK (rol IN ('ADMINISTRADOR','VENTAS','INVENTARIO')),
  clave_hash      varchar(200) NOT NULL,
  activo          boolean      NOT NULL DEFAULT true,
  creado_en       timestamptz  NOT NULL DEFAULT now()
);
