import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { listadoVentasApi, urlApi, ventaApi } from '../../testing/muestras';
import { hoyEnLima } from '../core/fechas';
import { VentasPagina } from './ventas';

describe('VentasPagina', () => {
  let fixture: ComponentFixture<VentasPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const porTestId = (id: string) => raiz().querySelector(`[data-testid="${id}"]`);
  const filasDeVentas = () => Array.from(raiz().querySelectorAll('tr[data-venta]'));
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre)!;

  const responder = (
    cuerpo: object | null,
    verificar?: (p: { desde: string | null; hasta: string | null }) => void,
    opciones?: { status: number; statusText: string },
  ) => {
    const req = http.expectOne((r) => r.url === urlApi('/ventas'));
    verificar?.({ desde: req.request.params.get('desde'), hasta: req.request.params.get('hasta') });
    req.flush(cuerpo, opciones);
    fixture.detectChanges();
  };

  const dosVentas = listadoVentasApi({
    ventas: [
      ventaApi({ id: 2, fecha: '2026-10-28T15:00:00.000Z', total: '9.00', cantidadArticulos: 2 }),
      ventaApi({ id: 1, fecha: '2026-10-28T14:00:00.000Z', total: '6.00', cantidadArticulos: 3 }),
    ],
    totalVendido: '15.00',
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VentasPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VentasPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('al abrir consulta el día de hoy (hora de Lima)', () => {
    responder(dosVentas, (p) => {
      expect(p).toEqual({ desde: hoyEnLima(), hasta: hoyEnLima() });
    });
    expect(raiz().querySelector<HTMLInputElement>('#desde')!.value).toBe(hoyEnLima());
  });

  it('lista las ventas con fecha, artículos y total, y muestra el total vendido', () => {
    responder(dosVentas);
    expect(filasDeVentas()).toHaveLength(2);
    expect(filasDeVentas()[0].textContent).toContain('#2');
    expect(filasDeVentas()[0].textContent).toContain('28/10/2026 10:00');
    expect(filasDeVentas()[0].textContent).toContain('S/ 9.00');
    expect(porTestId('cantidad')?.textContent).toContain('2 ventas');
    expect(porTestId('total')?.textContent).toContain('S/ 15.00');
  });

  it('avisa cuando no hay ventas y el total es cero', () => {
    responder(listadoVentasApi({ ventas: [], totalVendido: '0.00' }));
    expect(porTestId('sin-ventas')).not.toBeNull();
    expect(porTestId('total')?.textContent).toContain('S/ 0.00');
  });

  it('indica cuando el límite recorta la lista pero el total sigue siendo el de todas', () => {
    responder({ ...dosVentas, cantidadVentas: 130 });
    expect(porTestId('cantidad')?.textContent).toContain('130 ventas');
    expect(porTestId('cantidad')?.textContent).toContain('se muestran las 2 más recientes');
  });

  describe('detalle de cada venta', () => {
    beforeEach(() => responder(dosVentas));

    it('se despliega y se oculta por venta', () => {
      expect(raiz().querySelector('tr[data-detalle]')).toBeNull();

      raiz()
        .querySelector<HTMLButtonElement>('button[aria-label="Detalle de la venta 1"]')!
        .click();
      fixture.detectChanges();
      const detalle = raiz().querySelector('tr[data-detalle="1"]')!;
      expect(detalle.textContent).toContain('Agua 500 ml');
      expect(detalle.textContent).toContain('S/ 2.00');
      expect(detalle.textContent).toContain('S/ 6.00');
      expect(raiz().querySelector('tr[data-detalle="2"]')).toBeNull();

      raiz()
        .querySelector<HTMLButtonElement>('button[aria-label="Detalle de la venta 1"]')!
        .click();
      fixture.detectChanges();
      expect(raiz().querySelector('tr[data-detalle]')).toBeNull();
    });

    it('al consultar de nuevo se cierran los detalles abiertos', () => {
      raiz()
        .querySelector<HTMLButtonElement>('button[aria-label="Detalle de la venta 2"]')!
        .click();
      fixture.detectChanges();
      boton('Consultar').click();
      responder(dosVentas);
      expect(raiz().querySelector('tr[data-detalle]')).toBeNull();
    });
  });

  describe('filtros', () => {
    beforeEach(() => responder(dosVentas));

    it('consulta el rango elegido', () => {
      const desde = raiz().querySelector<HTMLInputElement>('#desde')!;
      const hasta = raiz().querySelector<HTMLInputElement>('#hasta')!;
      desde.value = '2026-10-01';
      desde.dispatchEvent(new Event('input'));
      hasta.value = '2026-10-28';
      hasta.dispatchEvent(new Event('input'));
      boton('Consultar').click();

      responder(dosVentas, (p) => expect(p).toEqual({ desde: '2026-10-01', hasta: '2026-10-28' }));
    });

    it('«Todas» consulta sin fechas', () => {
      boton('Todas').click();
      responder(dosVentas, (p) => expect(p).toEqual({ desde: null, hasta: null }));
      expect(raiz().querySelector<HTMLInputElement>('#desde')!.value).toBe('');
    });

    it('«Hoy» vuelve a la fecha de hoy', () => {
      boton('Todas').click();
      responder(dosVentas);
      boton('Hoy').click();
      responder(dosVentas, (p) => expect(p).toEqual({ desde: hoyEnLima(), hasta: hoyEnLima() }));
    });

    it('muestra el error de la API (rango invertido) en lugar de resultados', () => {
      boton('Consultar').click();
      responder({ message: 'La fecha "desde" no puede ser posterior a "hasta"' }, undefined, {
        status: 422,
        statusText: 'Unprocessable Entity',
      });
      expect(texto()).toContain('no puede ser posterior');
      expect(filasDeVentas()).toHaveLength(0);
    });
  });

  it('indica cuando no hay conexión con la API', () => {
    responder(null, undefined, { status: 0, statusText: 'Unknown Error' });
    expect(texto()).toContain('No se pudo conectar con el servidor');
  });
});
