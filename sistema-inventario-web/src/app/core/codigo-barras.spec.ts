import { FormControl } from '@angular/forms';
import { digitoVerificadorValido, esCodigoDeBarras, validarCodigoProducto } from './codigo-barras';

describe('código de barras (web)', () => {
  it.each(['96385074', '036000291452', '7750182001397'])('acepta el GTIN %s', (codigo) => {
    expect(esCodigoDeBarras(codigo)).toBe(true);
    expect(digitoVerificadorValido(codigo)).toBe(true);
  });

  it('el validador deja pasar vacío, códigos internos y EAN válidos', () => {
    for (const valor of ['', '  ', 'BEB-007', '7750182001397']) {
      expect(validarCodigoProducto(new FormControl(valor))).toBeNull();
    }
  });

  it('el validador marca un EAN mal escrito y los caracteres no permitidos', () => {
    expect(validarCodigoProducto(new FormControl('7750182001390'))).toEqual({ codigoBarras: true });
    expect(validarCodigoProducto(new FormControl('con espacio'))).toEqual({ caracteres: true });
  });
});
