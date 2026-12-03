import type { ReportesRepository } from './reportes.repository.js';
import { ReportesService } from './reportes.service.js';

describe('ReportesService', () => {
  const porDia = [
    { dia: '2026-11-28', cantidad: 0, total: '0.00' },
    { dia: '2026-11-29', cantidad: 2, total: '10.10' },
    { dia: '2026-11-30', cantidad: 1, total: '4.50' },
  ];
  const crear = (
    filas = porDia,
    horas = [
      { hora: 9, cantidad: 2 },
      { hora: 12, cantidad: 1 },
    ],
  ) => {
    const pedidos: number[] = [];
    const repositorio = {
      ventasPorDia: async (dias: number) => (pedidos.push(dias), filas),
      ventasPorHora: async () => horas,
      productosMasVendidos: async () => [],
      ventasPorCategoria: async () => [],
    } as unknown as ReportesRepository;
    return { servicio: new ReportesService(repositorio), pedidos };
  };

  it('resume el período: totales, hoy, ayer y ticket promedio en céntimos exactos', async () => {
    const { servicio } = crear();
    const r = await servicio.resumenVentas(3);
    expect(r).toMatchObject({
      desde: '2026-11-28',
      hasta: '2026-11-30',
      hoy: { cantidadVentas: 1, total: '4.50' },
      ayer: { cantidadVentas: 2, total: '10.10' },
      cantidadVentas: 3,
      totalVendido: '14.60',
      ticketPromedio: '4.87',
    });
    expect(r.porDia.map((d) => d.cantidadVentas)).toEqual([0, 2, 1]);
  });

  it('usa 14 días por defecto', async () => {
    const { servicio, pedidos } = crear();
    await servicio.resumenVentas();
    expect(pedidos).toEqual([14]);
  });

  it('completa con 0 las horas sin ventas entre la primera y la última', async () => {
    const { servicio } = crear();
    const r = await servicio.resumenVentas(3);
    expect(r.porHora).toEqual([
      { hora: 9, cantidadVentas: 2 },
      { hora: 10, cantidadVentas: 0 },
      { hora: 11, cantidadVentas: 0 },
      { hora: 12, cantidadVentas: 1 },
    ]);
  });

  it('sin ventas: ticket 0.00 y sin horas', async () => {
    const { servicio } = crear(
      porDia.map((d) => ({ ...d, cantidad: 0, total: '0.00' })),
      [],
    );
    const r = await servicio.resumenVentas(3);
    expect([r.totalVendido, r.ticketPromedio, r.porHora]).toEqual([
      '0.00',
      '0.00',
      [],
    ]);
  });
});
