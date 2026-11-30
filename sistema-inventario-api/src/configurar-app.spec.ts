import { origenesPermitidos } from './configurar-app.js';

describe('origenesPermitidos', () => {
  it('usa localhost:4200 si FRONTEND_URL no está definido o está vacío', () => {
    expect(origenesPermitidos(undefined)).toEqual(['http://localhost:4200']);
    expect(origenesPermitidos(' , ')).toEqual(['http://localhost:4200']);
  });

  it('acepta varios orígenes separados por comas y quita la barra final', () => {
    expect(
      origenesPermitidos(
        'https://minimarket.onrender.com/, http://localhost:4200',
      ),
    ).toEqual(['https://minimarket.onrender.com', 'http://localhost:4200']);
  });
});
