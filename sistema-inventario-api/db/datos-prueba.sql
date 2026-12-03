-- =============================================================================
--  Minimarket Don Lucho — Datos de prueba para demostraciones y capturas
--
--  Carga: 2 usuarios de demostración, 6 categorías, 30 productos (8 con código de
--  barras EAN-13 ficticio pero válido, para probar el lector; el resto con código
--  interno como los que genera el sistema), entradas de
--  apertura y reposición, y unas 90 ventas repartidas en los últimos 14 días
--  (incluido hoy). Algunos productos quedan en su stock mínimo para que se vean
--  las alertas de reposición.
--
--  Usuarios de demostración (contraseña de ambos: Demo2026!):
--    caja1     → rol VENTAS      (Rosa Díaz)
--    almacen1  → rol INVENTARIO  (Jorge Quispe)
--
--  Requisitos: esquema creado con schema.sql y un ADMINISTRADOR creado con
--  `npm run crear-admin`.
--
--  ADVERTENCIA: BORRA categorías, productos, ventas y movimientos existentes.
--  Úsalo solo en la base local o en una base de demostración, nunca con datos reales.
--
--  Uso (en la carpeta del proyecto, con Docker encendido):
--    cmd:        docker compose exec -T db psql -U bodega -d bodega < sistema-inventario-api\db\datos-prueba.sql
--    PowerShell: Get-Content sistema-inventario-api\db\datos-prueba.sql | docker compose exec -T db psql -U bodega -d bodega
--    Neon:       pegar este archivo en el SQL Editor de la consola de Neon
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_admin       integer;
  v_caja        integer;
  v_almacen     integer;
  v_hoy         date := (now() AT TIME ZONE 'America/Lima')::date;
  v_dia         date;
  v_fecha       timestamptz;
  v_venta       integer;
  v_lineas      integer;
  v_cantidad    integer;
  v_total       numeric(12,2);
  v_ventas_dia  integer;
  v_vendedor    integer;
  v_minutos_hoy integer := floor(extract(epoch FROM (now() - ((now() AT TIME ZONE 'America/Lima')::date AT TIME ZONE 'America/Lima'))) / 60)::int;
  p             record;
BEGIN
  SELECT id INTO v_admin FROM usuarios WHERE rol = 'ADMINISTRADOR' ORDER BY id LIMIT 1;
  IF v_admin IS NULL THEN
    RAISE EXCEPTION 'Primero crea un administrador con: npm run crear-admin -- admin "Nombre" "clave"';
  END IF;

  -- Semilla fija: cada ejecución genera los mismos datos.
  PERFORM setseed(0.42);

  -- ---------------------------------------------------------------- limpieza
  TRUNCATE movimientos_inventario, detalles_ventas, ventas, productos, categorias RESTART IDENTITY CASCADE;

  -- ---------------------------------------------------------------- usuarios
  INSERT INTO usuarios (nombre_usuario, nombre_completo, rol, clave_hash, id_usuario)
  VALUES
    ('caja1', 'Rosa Díaz', 'VENTAS',
     '$argon2id$v=19$m=19456,t=2,p=1$Dcy0v2D21kf3QuiWBkZwGg$59Eu4+PDqpp0JBLAV/4O1KlWn5aW+Tq/35hVRPILdo8', v_admin),
    ('almacen1', 'Jorge Quispe', 'INVENTARIO',
     '$argon2id$v=19$m=19456,t=2,p=1$Nq9Iq6mymP3CrzzxXnAZbg$MIn/JDkco104BZ8LBWm9k44luzcrAgiY/qzLRLFmR6I', v_admin)
  ON CONFLICT (nombre_usuario) DO UPDATE
    SET clave_hash = EXCLUDED.clave_hash, estado = true, rol = EXCLUDED.rol;

  SELECT id INTO v_caja    FROM usuarios WHERE nombre_usuario = 'caja1';
  SELECT id INTO v_almacen FROM usuarios WHERE nombre_usuario = 'almacen1';

  -- -------------------------------------------------------------- categorías
  INSERT INTO categorias (nombre, descripcion, id_usuario) VALUES
    ('Abarrotes',          'Arroz, azúcar, aceite, fideos y menestras', v_almacen),
    ('Bebidas',            'Aguas, gaseosas, jugos y rehidratantes',    v_almacen),
    ('Lácteos',            'Leche, yogur y quesos',                     v_almacen),
    ('Limpieza',           'Detergentes, lejía y lavavajillas',         v_almacen),
    ('Snacks y golosinas', 'Galletas, papas y chocolates',              v_almacen),
    ('Cuidado personal',   'Jabón, champú, papel higiénico',            v_almacen);

  -- ---------------------------------------------------------------- productos
  -- stock inicial 0: el stock solo entra por movimientos de inventario.
  INSERT INTO productos (codigo, nombre, precio, stock_minimo, id_categoria, id_usuario)
  SELECT d.codigo, d.nombre, d.precio, d.minimo, c.id, v_almacen
  FROM (VALUES
    ('7751234000054', 'Arroz Costeño 1 kg',             4.80, 15, 'Abarrotes'),
    ('ABA-002', 'Azúcar rubia Dulfina 1 kg',      4.20, 12, 'Abarrotes'),
    ('7751234000061', 'Aceite Primor 900 ml',           9.90, 10, 'Abarrotes'),
    ('ABA-004', 'Fideo spaghetti Don Vittorio 500 g', 3.50, 12, 'Abarrotes'),
    ('ABA-005', 'Atún Florida en aceite 170 g',   6.50, 10, 'Abarrotes'),
    ('ABA-006', 'Lenteja bebé 500 g',             5.20,  8, 'Abarrotes'),
    ('7751234000016', 'Agua San Luis sin gas 625 ml',   1.50, 24, 'Bebidas'),
    ('7751234000023', 'Inca Kola 500 ml',               2.80, 20, 'Bebidas'),
    ('7751234000030', 'Coca-Cola 1.5 L',                6.50, 12, 'Bebidas'),
    ('BEB-004', 'Jugo Frugos durazno 1 L',        4.90, 10, 'Bebidas'),
    ('BEB-005', 'Sporade tropical 500 ml',        2.50, 12, 'Bebidas'),
    ('7751234000047', 'Leche Gloria azul 400 g',        4.30, 24, 'Lácteos'),
    ('LAC-002', 'Yogurt Laive fresa 1 L',         7.20,  8, 'Lácteos'),
    ('LAC-003', 'Queso fresco Bonlé 250 g',       8.90,  6, 'Lácteos'),
    ('LAC-004', 'Mantequilla Laive 200 g',        8.50,  6, 'Lácteos'),
    ('7751234000085', 'Detergente Bolívar 750 g',      11.90,  8, 'Limpieza'),
    ('LIM-002', 'Lejía Clorox 1 L',               4.50, 10, 'Limpieza'),
    ('LIM-003', 'Lavavajillas Ayudín 500 g',      5.90,  8, 'Limpieza'),
    ('LIM-004', 'Esponja Scotch-Brite x3',        4.80,  6, 'Limpieza'),
    ('SNA-001', 'Galletas Soda Field x6',         3.20, 15, 'Snacks y golosinas'),
    ('SNA-002', 'Papas Lay''s clásicas 42 g',     2.50, 15, 'Snacks y golosinas'),
    ('7751234000078', 'Chocolate Sublime 30 g',         1.80, 20, 'Snacks y golosinas'),
    ('SNA-004', 'Galletas Casino menta x6',       3.00, 12, 'Snacks y golosinas'),
    ('SNA-005', 'Caramelos Halls x12',            1.20, 15, 'Snacks y golosinas'),
    ('CUI-001', 'Papel higiénico Elite x4',       6.90, 10, 'Cuidado personal'),
    ('CUI-002', 'Jabón Protex 110 g',             3.90, 10, 'Cuidado personal'),
    ('CUI-003', 'Champú H&S 375 ml',             18.90,  4, 'Cuidado personal'),
    ('CUI-004', 'Pasta dental Colgate 75 ml',     5.50,  8, 'Cuidado personal'),
    ('CUI-005', 'Desodorante Rexona aerosol',    13.90,  4, 'Cuidado personal')
  ) AS d(codigo, nombre, precio, minimo, categoria)
  JOIN categorias c ON c.nombre = d.categoria;

  -- Un producto descontinuado (desactivado) para mostrar ese estado.
  INSERT INTO productos (codigo, nombre, precio, stock_minimo, estado, id_categoria, id_usuario)
  SELECT 'BEB-099', 'Gaseosa Kola Real 3 L (descontinuada)', 7.50, 0, false, id, v_almacen
  FROM categorias WHERE nombre = 'Bebidas';

  -- --------------------------------------------------- entradas de apertura
  -- Hace 14 días se registró la mercadería inicial de cada producto activo.
  CREATE TEMP TABLE stock_simulado ON COMMIT DROP AS
    SELECT id, stock_minimo, 0 AS stock FROM productos WHERE estado;

  FOR p IN SELECT id, stock_minimo FROM productos WHERE estado ORDER BY id LOOP
    v_cantidad := p.stock_minimo * 3 + floor(random() * 20)::int;
    INSERT INTO movimientos_inventario (id_producto, tipo, cantidad, fecha, id_usuario)
    VALUES (p.id, 'ENTRADA', v_cantidad,
            ((v_hoy - 14) + time '07:30' + (p.id * interval '1 minute')) AT TIME ZONE 'America/Lima',
            v_almacen);
    UPDATE stock_simulado SET stock = stock + v_cantidad WHERE id = p.id;
  END LOOP;

  -- ------------------------------------------- ventas de los últimos 14 días
  FOR i IN REVERSE 13..0 LOOP
    v_dia := v_hoy - i;

    -- Reposición semanal (los lunes) de lo que esté cerca del mínimo.
    IF extract(isodow FROM v_dia) = 1 AND i > 0 THEN
      FOR p IN SELECT id, stock_minimo, stock FROM stock_simulado
               WHERE stock <= stock_minimo * 2 ORDER BY id LOOP
        v_cantidad := p.stock_minimo * 2 + 6;
        INSERT INTO movimientos_inventario (id_producto, tipo, cantidad, fecha, id_usuario)
        VALUES (p.id, 'ENTRADA', v_cantidad,
                (v_dia + time '07:45') AT TIME ZONE 'America/Lima', v_almacen);
        UPDATE stock_simulado SET stock = stock + v_cantidad WHERE id = p.id;
      END LOOP;
    END IF;

    -- Más ventas los fines de semana; hoy solo las de la mañana.
    v_ventas_dia := CASE WHEN extract(isodow FROM v_dia) IN (6, 7) THEN 8 ELSE 5 END
                    + floor(random() * 3)::int;

    FOR n IN 1..v_ventas_dia LOOP
      IF i > 0 THEN
        -- Días anteriores: horario de atención de 08:00 a 21:00.
        v_fecha := (v_dia + time '08:00'
                    + (floor(random() * 13 * 60) * interval '1 minute')) AT TIME ZONE 'America/Lima';
      ELSIF v_minutos_hoy >= 10 THEN
        -- Hoy: solo ventas ya ocurridas (de las últimas 13 h como máximo), nunca en el futuro.
        v_fecha := now() - ((1 + floor(random() * LEAST(v_minutos_hoy - 1, 13 * 60))) * interval '1 minute');
      ELSE
        CONTINUE;
      END IF;

      v_vendedor := CASE WHEN random() < 0.8 THEN v_caja ELSE v_admin END;
      INSERT INTO ventas (fecha, total, id_usuario)
      VALUES (v_fecha, 0, v_vendedor)
      RETURNING id INTO v_venta;

      v_lineas := 1 + floor(random() * 4)::int;
      v_total := 0;

      FOR p IN
        SELECT s.id, pr.precio FROM stock_simulado s JOIN productos pr ON pr.id = s.id
        WHERE s.stock > 0 ORDER BY random() LIMIT v_lineas
      LOOP
        SELECT LEAST(1 + floor(random() * 3)::int, stock) INTO v_cantidad
        FROM stock_simulado WHERE id = p.id;

        INSERT INTO detalles_ventas (id_venta, id_producto, cantidad, precio_vendido, creado_el)
        VALUES (v_venta, p.id, v_cantidad, p.precio, v_fecha);
        INSERT INTO movimientos_inventario (id_producto, tipo, cantidad, fecha, id_venta, id_usuario)
        VALUES (p.id, 'SALIDA', v_cantidad, v_fecha, v_venta, v_vendedor);
        UPDATE stock_simulado SET stock = stock - v_cantidad WHERE id = p.id;
        v_total := v_total + v_cantidad * p.precio;
      END LOOP;

      IF v_total = 0 THEN
        DELETE FROM ventas WHERE id = v_venta;  -- sin stock disponible: no hubo venta
      ELSE
        UPDATE ventas SET total = v_total, creado_el = v_fecha WHERE id = v_venta;
      END IF;
    END LOOP;
  END LOOP;

  -- Algunos productos quedan justo en su mínimo o por debajo (alertas de reposición).
  FOR p IN SELECT s.id, s.stock, s.stock_minimo FROM stock_simulado s
           JOIN productos pr ON pr.id = s.id
           WHERE pr.codigo IN ('LAC-003', 'CUI-003', 'ABA-005', 'BEB-004') LOOP
    IF p.stock > p.stock_minimo THEN
      v_cantidad := p.stock - p.stock_minimo + (p.id % 3);
      v_cantidad := LEAST(v_cantidad, p.stock);
      v_fecha := (v_hoy - 1 + time '19:30') AT TIME ZONE 'America/Lima';
      INSERT INTO ventas (fecha, total, id_usuario) VALUES (v_fecha, 0, v_caja) RETURNING id INTO v_venta;
      INSERT INTO detalles_ventas (id_venta, id_producto, cantidad, precio_vendido, creado_el)
      SELECT v_venta, id, v_cantidad, precio, v_fecha FROM productos WHERE id = p.id;
      INSERT INTO movimientos_inventario (id_producto, tipo, cantidad, fecha, id_venta, id_usuario)
      VALUES (p.id, 'SALIDA', v_cantidad, v_fecha, v_venta, v_caja);
      UPDATE ventas SET total = (SELECT sum(cantidad * precio_vendido) FROM detalles_ventas WHERE id_venta = v_venta),
                        creado_el = v_fecha
      WHERE id = v_venta;
      UPDATE stock_simulado SET stock = stock - v_cantidad WHERE id = p.id;
    END IF;
  END LOOP;

  -- El stock de cada producto = suma de sus movimientos (misma regla que la aplicación).
  UPDATE productos pr
  SET stock = COALESCE((
    SELECT sum(CASE m.tipo WHEN 'ENTRADA' THEN m.cantidad ELSE -m.cantidad END)
    FROM movimientos_inventario m WHERE m.id_producto = pr.id), 0);

  -- creado_el = momento del hecho (actualizado_el lo fija el trigger al cargar).
  UPDATE movimientos_inventario SET creado_el = fecha;
END $$;

COMMIT;

-- Resumen de lo cargado
SELECT
  (SELECT count(*) FROM categorias)                                AS categorias,
  (SELECT count(*) FROM productos)                                 AS productos,
  (SELECT count(*) FROM productos WHERE estado AND stock <= stock_minimo) AS por_reponer,
  (SELECT count(*) FROM ventas)                                    AS ventas,
  (SELECT count(*) FROM ventas
    WHERE (fecha AT TIME ZONE 'America/Lima')::date = (now() AT TIME ZONE 'America/Lima')::date) AS ventas_hoy,
  (SELECT sum(total) FROM ventas)                                  AS total_vendido;
