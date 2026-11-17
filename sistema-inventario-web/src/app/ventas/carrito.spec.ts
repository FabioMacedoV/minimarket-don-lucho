import { productoApi } from '../../testing/muestras';
import { Producto } from '../productos/producto';
import { Carrito, CarritoError } from './carrito';

const producto = (cambios = {}) => Producto.desdeApi(productoApi(cambios));
const agua = (stock = 10) =>
  producto({ id: 1, codigo: 'AGUA', nombre: 'Agua', precio: '2.00', stock });
const arroz = (stock = 10) =>
  producto({ id: 2, codigo: 'ARR', nombre: 'Arroz', precio: '4.50', stock });

describe('Carrito', () => {
  let carrito: Carrito;

  beforeEach(() => {
    carrito = new Carrito();
  });

  it('empieza vacío con total 0.00', () => {
    expect(carrito.estaVacio()).toBe(true);
    expect(carrito.total()).toBe('0.00');
    expect(carrito.cantidadArticulos()).toBe(0);
  });

  describe('total preliminar', () => {
    it('ejemplo del documento: 3 botellas a S/ 2.00 suman S/ 6.00', () => {
      carrito.agregar(agua(), 3);
      expect(carrito.total()).toBe('6.00');
      expect(carrito.totalFormateado()).toBe('S/ 6.00');
      expect(carrito.cantidadArticulos()).toBe(3);
    });

    it('suma varias líneas sin errores de punto flotante', () => {
      carrito.agregar(producto({ id: 1, precio: '0.10', stock: 10 }), 3);
      carrito.agregar(producto({ id: 2, precio: '19.99', stock: 10 }), 3);
      expect(carrito.totalCentimos()).toBe(30 + 5997);
      expect(carrito.total()).toBe('60.27');
    });

    it('se recalcula al cambiar la cantidad o quitar una línea', () => {
      carrito.agregar(agua(), 1);
      carrito.agregar(arroz(), 2);
      expect(carrito.total()).toBe('11.00');
      carrito.cambiarCantidad(1, 4);
      expect(carrito.total()).toBe('17.00');
      carrito.quitar(2);
      expect(carrito.total()).toBe('8.00');
    });
  });

  describe('agregar', () => {
    it('usa cantidad 1 por defecto y acumula si el producto ya estaba', () => {
      carrito.agregar(agua());
      carrito.agregar(agua(), 2);
      expect(carrito.lineas()).toHaveLength(1);
      expect(carrito.cantidadDe(1)).toBe(3);
    });

    it('mantiene el orden en que se agregaron los productos', () => {
      carrito.agregar(arroz());
      carrito.agregar(agua());
      expect(carrito.lineas().map((l) => l.producto.id)).toEqual([2, 1]);
    });

    it('permite llevar exactamente todo el stock', () => {
      carrito.agregar(agua(4), 4);
      expect(carrito.cantidadDe(1)).toBe(4);
    });

    it('rechaza superar el stock, también al acumular, sin modificar el carrito', () => {
      carrito.agregar(agua(5), 3);
      expect(() => carrito.agregar(agua(5), 3)).toThrow(
        /Stock insuficiente.*disponible 5, solicitado 6/,
      );
      expect(carrito.cantidadDe(1)).toBe(3);
    });

    it.each([0, -1, 1.5, NaN])('rechaza la cantidad %s', (cantidad) => {
      expect(() => carrito.agregar(agua(), cantidad)).toThrow(CarritoError);
      expect(carrito.estaVacio()).toBe(true);
    });

    it('rechaza productos desactivados', () => {
      expect(() => carrito.agregar(producto({ activo: false }))).toThrow(/desactivado/);
      expect(carrito.estaVacio()).toBe(true);
    });

    it('rechaza productos sin stock', () => {
      expect(() => carrito.agregar(agua(0))).toThrow(/Stock insuficiente/);
    });
  });

  describe('cambiarCantidad', () => {
    beforeEach(() => carrito.agregar(agua(5), 2));

    it('fija la cantidad de la línea', () => {
      carrito.cambiarCantidad(1, 5);
      expect(carrito.cantidadDe(1)).toBe(5);
    });

    it('rechaza cantidades inválidas o por encima del stock y deja la línea igual', () => {
      expect(() => carrito.cambiarCantidad(1, 6)).toThrow(/Stock insuficiente/);
      expect(() => carrito.cambiarCantidad(1, 0)).toThrow(CarritoError);
      expect(() => carrito.cambiarCantidad(1, 2.5)).toThrow(CarritoError);
      expect(carrito.cantidadDe(1)).toBe(2);
    });

    it('rechaza un producto que no está en la venta', () => {
      expect(() => carrito.cambiarCantidad(99, 1)).toThrow(/no está en la venta/);
    });
  });

  describe('quitar y vaciar', () => {
    it('quitar elimina solo esa línea y es inofensivo si no existe', () => {
      carrito.agregar(agua());
      carrito.agregar(arroz());
      carrito.quitar(1);
      carrito.quitar(99);
      expect(carrito.lineas().map((l) => l.producto.id)).toEqual([2]);
    });

    it('vaciar deja el carrito en cero', () => {
      carrito.agregar(agua(), 2);
      carrito.vaciar();
      expect(carrito.estaVacio()).toBe(true);
      expect(carrito.total()).toBe('0.00');
    });
  });

  describe('aSolicitud', () => {
    it('envía solo producto y cantidad, nunca precio', () => {
      carrito.agregar(agua(), 3);
      carrito.agregar(arroz(), 1);
      expect(carrito.aSolicitud()).toEqual({
        items: [
          { productoId: 1, cantidad: 3 },
          { productoId: 2, cantidad: 1 },
        ],
      });
    });

    it('rechaza un carrito vacío', () => {
      expect(() => carrito.aSolicitud()).toThrow(/al menos un producto/);
    });
  });

  describe('sincronizar', () => {
    it('actualiza stock y precio de las líneas con datos recién consultados', () => {
      carrito.agregar(agua(10), 4);
      carrito.sincronizar([producto({ id: 1, nombre: 'Agua', precio: '2.50', stock: 3 })]);

      const linea = carrito.lineas()[0];
      expect(linea.producto.stock).toBe(3);
      expect(linea.cantidad).toBe(4);
      expect(carrito.total()).toBe('10.00');
      // Con el stock real a la vista, ya no se puede acumular más.
      expect(() => carrito.agregar(linea.producto, 1)).toThrow(/Stock insuficiente/);
    });

    it('deja intactas las líneas cuyo producto no vino en la lista', () => {
      carrito.agregar(agua(), 2);
      carrito.sincronizar([]);
      expect(carrito.cantidadDe(1)).toBe(2);
    });
  });
});
