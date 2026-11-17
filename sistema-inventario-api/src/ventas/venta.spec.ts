import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Producto } from '../productos/producto.js';
import { Venta } from './venta.js';

const producto = (
  id: number,
  precio: string | number,
  stock: number,
  extra = {},
) =>
  new Producto({
    id,
    codigo: `P${id}`,
    nombre: `Producto ${id}`,
    precio,
    stock,
    ...extra,
  });

describe('Venta', () => {
  describe('ejemplo del documento', () => {
    it('10 botellas a S/ 2.00: vender 3 guarda total S/ 6.00 y deja stock 7', () => {
      const agua = producto(1, '2.00', 10);
      const venta = new Venta();
      venta.agregarProducto(agua, 3);

      expect(venta.total).toBe('6.00');
      expect(agua.stock).toBe(7);
      expect(venta.detalles).toHaveLength(1);
      expect(venta.detalles[0].precioVendido).toBe('2.00');
    });
  });

  describe('agregarProducto', () => {
    it('suma varios productos en el total y en la cantidad de artículos', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, '2.00', 10), 3);
      venta.agregarProducto(producto(2, '4.50', 10), 2);
      venta.agregarProducto(producto(3, '0.10', 10), 3);
      expect(venta.total).toBe('15.30');
      expect(venta.cantidadArticulos).toBe(8);
    });

    it('congela el precio: cambiar el del catálogo después no altera la venta', () => {
      const agua = producto(1, '2.00', 10);
      const venta = new Venta();
      venta.agregarProducto(agua, 2);
      agua.cambiarPrecio('9.99');
      expect(venta.detalles[0].precioVendido).toBe('2.00');
      expect(venta.total).toBe('4.00');
    });

    it('rechaza una cantidad que supera el stock y deja venta y producto intactos', () => {
      const agua = producto(1, '2.00', 2);
      const venta = new Venta();
      expect(() => venta.agregarProducto(agua, 3)).toThrow(
        /Stock insuficiente/,
      );
      expect(agua.stock).toBe(2);
      expect(venta.detalles).toHaveLength(0);
      expect(venta.total).toBe('0.00');
    });

    it.each([0, -1, 1.5, NaN])(
      'rechaza la cantidad %s sin tocar el stock',
      (cantidad) => {
        const agua = producto(1, '2.00', 10);
        const venta = new Venta();
        expect(() => venta.agregarProducto(agua, cantidad)).toThrow(
          ReglaNegocioError,
        );
        expect(agua.stock).toBe(10);
        expect(venta.detalles).toHaveLength(0);
      },
    );

    it('permite vender exactamente todo el stock', () => {
      const agua = producto(1, '2.00', 4);
      new Venta().agregarProducto(agua, 4);
      expect(agua.stock).toBe(0);
    });

    it('rechaza productos desactivados', () => {
      const viejo = producto(1, '2.00', 10, { activo: false });
      expect(() => new Venta().agregarProducto(viejo, 1)).toThrow(
        /desactivado/,
      );
      expect(viejo.stock).toBe(10);
    });

    it('rechaza el mismo producto dos veces en la misma venta', () => {
      const agua = producto(1, '2.00', 10);
      const venta = new Venta();
      venta.agregarProducto(agua, 2);
      expect(() => venta.agregarProducto(agua, 1)).toThrow(
        /ya está en la venta/,
      );
      expect(agua.stock).toBe(8);
    });

    it('rechaza productos sin id (no registrados)', () => {
      const sinId = new Producto({
        codigo: 'X',
        nombre: 'X',
        precio: 1,
        stock: 5,
      });
      expect(() => new Venta().agregarProducto(sinId, 1)).toThrow(
        /no está registrado/,
      );
    });

    it('rechaza un total que supera el máximo de la base de datos', () => {
      const caro = producto(1, '99999999.99', 100_000);
      expect(() => new Venta().agregarProducto(caro, 2000)).toThrow(
        /total de la venta supera/,
      );
      expect(caro.stock).toBe(100_000);
    });

    it('no permite modificar una venta ya registrada', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, 1, 5), 1);
      venta.confirmarGuardado(1, new Date());
      expect(() => venta.agregarProducto(producto(2, 1, 5), 1)).toThrow(
        /ya registrada/,
      );
    });
  });

  describe('detalles', () => {
    it('la lista expuesta es una copia: no se puede alterar la venta desde fuera', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, 2, 5), 1);
      (venta.detalles as unknown[]).pop();
      expect(venta.detalles).toHaveLength(1);
    });
  });

  describe('validarCompleta', () => {
    it('rechaza una venta sin productos', () => {
      expect(() => new Venta().validarCompleta()).toThrow(
        /al menos un producto/,
      );
    });

    it('acepta una venta con productos', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, 2, 5), 1);
      expect(() => venta.validarCompleta()).not.toThrow();
    });
  });

  describe('movimientosDeSalida', () => {
    it('genera una SALIDA por detalle ligada al id de la venta', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, 2, 10), 3);
      venta.agregarProducto(producto(2, 4, 10), 1);
      venta.confirmarGuardado(7, new Date());

      const movimientos = venta.movimientosDeSalida();
      expect(
        movimientos.map((m) => [m.productoId, m.tipo, m.cantidad, m.ventaId]),
      ).toEqual([
        [1, 'SALIDA', 3, 7],
        [2, 'SALIDA', 1, 7],
      ]);
    });

    it('exige que la venta esté guardada primero', () => {
      const venta = new Venta();
      venta.agregarProducto(producto(1, 2, 10), 3);
      expect(() => venta.movimientosDeSalida()).toThrow(/guardarse antes/);
    });
  });

  describe('persistencia y serialización', () => {
    it('confirmarGuardado solo funciona una vez', () => {
      const venta = new Venta();
      venta.confirmarGuardado(1, new Date());
      expect(() => venta.confirmarGuardado(2, new Date())).toThrow(
        ReglaNegocioError,
      );
    });

    it('desdeFilas reconstruye la venta con su total y detalles', () => {
      const fecha = new Date('2026-10-28T15:00:00Z');
      const venta = Venta.desdeFilas({ id: 3, fecha, total: '6.00' }, [
        {
          id: 1,
          venta_id: 3,
          producto_id: 1,
          cantidad: 3,
          precio_vendido: '2.00',
          producto_codigo: 'AGUA',
          producto_nombre: 'Agua',
        },
      ]);
      expect(JSON.parse(JSON.stringify(venta))).toEqual({
        id: 3,
        fecha: fecha.toISOString(),
        total: '6.00',
        cantidadArticulos: 3,
        detalles: [
          {
            id: 1,
            productoId: 1,
            productoCodigo: 'AGUA',
            productoNombre: 'Agua',
            cantidad: 3,
            precioVendido: '2.00',
            subtotal: '6.00',
          },
        ],
      });
    });
  });
});
