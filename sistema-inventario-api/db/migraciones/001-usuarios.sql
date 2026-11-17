-- Agrega la tabla de usuarios SIN tocar los datos existentes.
-- Úsalo en bases que ya tienen datos (schema.sql las borraría).
CREATE TABLE IF NOT EXISTS usuario (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_usuario  varchar(30)  NOT NULL UNIQUE,
  nombre_completo varchar(120) NOT NULL,
  rol             varchar(15)  NOT NULL CHECK (rol IN ('ADMINISTRADOR','VENTAS','INVENTARIO')),
  clave_hash      varchar(200) NOT NULL,
  activo          boolean      NOT NULL DEFAULT true,
  creado_en       timestamptz  NOT NULL DEFAULT now()
);
