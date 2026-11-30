import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Producto } from './producto.js';

const aguaBase = { codigo: 'AGUA-500', nombre: 'Agua 500 ml', precio: 2 };

describe('Producto', () => {
  describe('creación', () => {
    it('crea un producto con stock 0 y activo por defecto', () => {
      const p = new Producto(aguaBase);
      expect(p.stock).toBe(0);
      expect(p.stockMinimo).toBe(0);
      expect(p.activo).toBe(true);
      expect(p.precio).toBe('2.00');
    });

    it('recorta espacios en código y nombre', () => {
      const p = new Producto({
        ...aguaBase,
        codigo: '  A1 ',
        nombre: ' Arroz ',
      });
      expect(p.codigo).toBe('A1');
      expect(p.nombre).toBe('Arroz');
    });

    it.each([-1, 'abc', '1.234', '', NaN])('rechaza el precio %s', (precio) => {
      expect(
        () => new Producto({ ...aguaBase, precio: precio as number }),
      ).toThrow(ReglaNegocioError);
    });

    it('rechaza código o nombre vacíos', () => {
      expect(() => new Producto({ ...aguaBase, codigo: '  ' })).toThrow(
        ReglaNegocioError,
      );
      expect(() => new Producto({ ...aguaBase, nombre: '' })).toThrow(
        ReglaNegocioError,
      );
    });

    it('rechaza stock o stock mínimo negativos o decimales', () => {
      expect(() => new Producto({ ...aguaBase, stock: -1 })).toThrow(
        ReglaNegocioError,
      );
      expect(() => new Producto({ ...aguaBase, stockMinimo: 1.5 })).toThrow(
        ReglaNegocioError,
      );
    });
  });

  describe('precio', () => {
    it('conserva los decimales sin errores de punto flotante', () => {
      expect(new Producto({ ...aguaBase, precio: 19.99 }).precioCentimos).toBe(
        1999,
      );
      expect(new Producto({ ...aguaBase, precio: '0.10' }).precioCentimos).toBe(
        10,
      );
      expect(new Producto({ ...aguaBase, precio: 0.3 }).precio).toBe('0.30');
    });

    it('cambiarPrecio valida el nuevo valor', () => {
      const p = new Producto(aguaBase);
      p.cambiarPrecio('3.50');
      expect(p.precio).toBe('3.50');
      expect(() => p.cambiarPrecio(-2)).toThrow(ReglaNegocioError);
      expect(p.precio).toBe('3.50');
    });
  });

  describe('stock', () => {
    it('ejemplo del documento: 10 botellas, vender 3 deja 7, entrada de 12 deja 19', () => {
      const p = new Producto({ ...aguaBase, stock: 10 });
      p.descontarStock(3);
      expect(p.stock).toBe(7);
      p.aumentarStock(12);
      expect(p.stock).toBe(19);
    });

    it('rechaza descontar más que el stock y no lo modifica', () => {
      const p = new Producto({ ...aguaBase, stock: 2 });
      expect(() => p.descontarStock(3)).toThrow(/Stock insuficiente/);
      expect(p.stock).toBe(2);
    });

    it('permite descontar exactamente todo el stock', () => {
      const p = new Producto({ ...aguaBase, stock: 4 });
      p.descontarStock(4);
      expect(p.stock).toBe(0);
    });

    it.each([0, -1, 1.5, NaN])('rechaza la cantidad %s', (cantidad) => {
      const p = new Producto({ ...aguaBase, stock: 5 });
      expect(() => p.aumentarStock(cantidad)).toThrow(ReglaNegocioError);
      expect(() => p.descontarStock(cantidad)).toThrow(ReglaNegocioError);
      expect(p.stock).toBe(5);
    });

    it('hayStockPara compara contra el stock disponible', () => {
      const p = new Producto({ ...aguaBase, stock: 5 });
      expect(p.hayStockPara(5)).toBe(true);
      expect(p.hayStockPara(6)).toBe(false);
    });
  });

  describe('alerta de stock bajo', () => {
    it('es verdadera cuando stock <= stock mínimo', () => {
      expect(
        new Producto({
          ...aguaBase,
          stock: 5,
          stockMinimo: 5,
        }).tieneStockBajo(),
      ).toBe(true);
      expect(
        new Producto({
          ...aguaBase,
          stock: 4,
          stockMinimo: 5,
        }).tieneStockBajo(),
      ).toBe(true);
      expect(
        new Producto({
          ...aguaBase,
          stock: 6,
          stockMinimo: 5,
        }).tieneStockBajo(),
      ).toBe(false);
    });

    it('se actualiza al descontar stock', () => {
      const p = new Producto({ ...aguaBase, stock: 6, stockMinimo: 5 });
      p.descontarStock(1);
      expect(p.tieneStockBajo()).toBe(true);
    });
  });

  describe('estado', () => {
    it('se desactiva y reactiva sin perder datos', () => {
      const p = new Producto({ ...aguaBase, stock: 3 });
      p.desactivar();
      expect(p.activo).toBe(false);
      p.activar();
      expect(p.activo).toBe(true);
      expect(p.stock).toBe(3);
    });
  });

  describe('identidad y serialización', () => {
    it('asignarId solo funciona una vez', () => {
      const p = new Producto(aguaBase);
      p.asignarId(7);
      expect(p.id).toBe(7);
      expect(() => p.asignarId(8)).toThrow(ReglaNegocioError);
    });

    it('desdeFila convierte el numeric de pg y toJSON expone el precio como texto', () => {
      const p = Producto.desdeFila({
        id: 1,
        codigo: 'A',
        nombre: 'Arroz',
        precio: '4.50',
        stock: 1,
        stock_minimo: 2,
        estado: true,
      });
      expect(JSON.parse(JSON.stringify(p))).toEqual({
        id: 1,
        codigo: 'A',
        nombre: 'Arroz',
        precio: '4.50',
        stock: 1,
        stockMinimo: 2,
        activo: true,
        stockBajo: true,
        idCategoria: null,
        categoria: null,
      });
    });
  });
});
