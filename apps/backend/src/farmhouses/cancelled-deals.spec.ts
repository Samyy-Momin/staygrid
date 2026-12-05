import { FarmhousesService } from './farmhouses.service';

const ist = (date: string, hour: number) => new Date(new Date(`${date}T00:00:00.000Z`).getTime() + (hour - 5.5) * 3_600_000);

describe('FarmhousesService.findCancelledDeals', () => {
  beforeAll(() => jest.useFakeTimers().setSystemTime(ist('2026-12-01', 8)));
  afterAll(() => jest.useRealTimers());

  it('returns only reopened upcoming dates that are still free', async () => {
    const prisma: any = {
      booking: {
        findMany: jest
          .fn()
          // 1st call: cancelled bookings
          .mockResolvedValueOnce([
            { farmhouseId: 'free', checkIn: ist('2026-12-05', 10), checkOut: ist('2026-12-05', 22) },
            { farmhouseId: 'rebooked', checkIn: ist('2026-12-06', 10), checkOut: ist('2026-12-06', 22) },
          ])
          // 2nd call: live bookings
          .mockResolvedValueOnce([{ farmhouseId: 'rebooked', checkIn: ist('2026-12-06', 10), checkOut: ist('2026-12-07', 10) }]),
      },
      blockedDateRange: { findMany: jest.fn().mockResolvedValue([]) },
      farmhouse: { findMany: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: string) => ({ id, title: id })))) },
    };
    const svc = new FarmhousesService(prisma);
    const deals: any[] = await svc.findCancelledDeals();
    expect(deals.map((d) => d.id)).toEqual(['free']);
    expect(deals[0].reopened.date).toBe('2026-12-05');
  });
});
