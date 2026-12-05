import {
  digitoVerificadorValido,
  esCodigoDeBarras,
  formatearCodigoInterno,
  prefijoCodigoInterno,
} from './codigo-barras.js';

describe('códigos de barras', () => {
  it.each([
    '96385074',
    '036000291452',
    '4006381333931',
    '7750182001397',
    '10012345678902',
  ])('acepta el GTIN válido %s', (codigo) => {
    expect(esCodigoDeBarras(codigo)).toBe(true);
    expect(digitoVerificadorValido(codigo)).toBe(true);
  });

  it.each(['96385075', '036000291453', '4006381333932', '7750182001390'])(
    'detecta el dígito verificador incorrecto de %s',
    (codigo) => {
      expect(digitoVerificadorValido(codigo)).toBe(false);
    },
  );

  it.each(['BEB-001', 'AGUA', '12345', '123456789', 'A006381333931'])(
    '%s no es un código de barras GTIN',
    (codigo) => {
      expect(esCodigoDeBarras(codigo)).toBe(false);
    },
  );
});

describe('códigos internos', () => {
  it.each([
    ['Bebidas', 'BEB'],
    ['Lácteos', 'LAC'],
    ['Snacks y golosinas', 'SNA'],
    ['Té', 'INT'],
    [null, 'INT'],
  ])('la categoría %s usa el prefijo %s', (categoria, prefijo) => {
    expect(prefijoCodigoInterno(categoria)).toBe(prefijo);
  });

  it('rellena el correlativo con ceros hasta 3 dígitos', () => {
    expect(formatearCodigoInterno('BEB', 7)).toBe('BEB-007');
    expect(formatearCodigoInterno('BEB', 1234)).toBe('BEB-1234');
  });
});
