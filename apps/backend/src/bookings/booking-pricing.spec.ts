import { BookingsService } from './bookings.service';

// IST instant helper: "2026-12-07" + hour -> UTC Date
const ist = (date: string, hour: number) => new Date(new Date(`${date}T00:00:00.000Z`).getTime() + (hour - 5.5) * 3_600_000);

const farmhouse = {
  id: 'f1',
  price12Hours: 10000,
  price24Hours: 18000,
  weekendPrice12Hours: 14000,
  weekendPrice24Hours: 25000,
  capacity: 20,
  maxIncludedGuests: 30,
  extraGuestFee: 500,
  tokenAmount: 2000,
};

function makeService(opts: { bookings?: any[]; blocked?: any[]; overrides?: any[]; override?: any } = {}) {
  const prisma: any = {
    farmhouse: { findUnique: jest.fn().mockResolvedValue(farmhouse) },
    pricingOverride: {
      findUnique: jest.fn().mockResolvedValue(opts.override ?? null),
      findMany: jest.fn().mockResolvedValue(opts.overrides ?? []),
    },
    booking: { findMany: jest.fn().mockResolvedValue(opts.bookings ?? []) },
    blockedDateRange: { findMany: jest.fn().mockResolvedValue(opts.blocked ?? []) },
  };
  return new BookingsService(prisma, {} as any, {} as any, {} as any);
}

describe('BookingsService.quote', () => {
  it('prices a weekday 12h stay with the flat token', async () => {
    // 2026-12-07 is a Monday
    const q = await makeService().quote({
      farmhouseId: 'f1', checkIn: ist('2026-12-07', 10).toISOString(), checkOut: ist('2026-12-07', 22).toISOString(),
      bookingType: '12H', adults: 10, children: 0,
    });
    expect(q.totalAmount).toBe(10000);
    expect(q.tokenPaid).toBe(2000);
    expect(q.remainingDue).toBe(8000);
  });

  it('uses the weekend rate and charges extra guests over capacity', async () => {
    // 2026-12-05 is a Saturday; 23 guests = 3 extra x 500
    const q = await makeService().quote({
      farmhouseId: 'f1', checkIn: ist('2026-12-05', 10).toISOString(), checkOut: ist('2026-12-06', 10).toISOString(),
      bookingType: '24H', adults: 20, children: 3,
    });
    expect(q.basePrice).toBe(25000);
    expect(q.extraGuests).toBe(3);
    expect(q.totalAmount).toBe(26500);
  });

  it('charges multi-day stays in full upfront', async () => {
    const q = await makeService().quote({
      farmhouseId: 'f1', checkIn: ist('2026-12-07', 10).toISOString(), checkOut: ist('2026-12-09', 10).toISOString(),
      bookingType: 'CUSTOM', adults: 2, children: 0,
    });
    expect(q.nights).toBe(2);
    expect(q.totalAmount).toBe(36000);
    expect(q.tokenPaid).toBe(36000);
  });

  it('applies an owner price override', async () => {
    const q = await makeService({ override: { price12Hours: 7000, price24Hours: null } }).quote({
      farmhouseId: 'f1', checkIn: ist('2026-12-07', 10).toISOString(), checkOut: ist('2026-12-07', 22).toISOString(),
      bookingType: '12H', adults: 2, children: 0,
    });
    expect(q.totalAmount).toBe(7000);
    expect(q.priceOverridden).toBe(true);
  });

  it('rejects more guests than allowed', async () => {
    await expect(
      makeService().quote({
        farmhouseId: 'f1', checkIn: ist('2026-12-07', 10).toISOString(), checkOut: ist('2026-12-07', 22).toISOString(),
        bookingType: '12H', adults: 31, children: 0,
      }),
    ).rejects.toThrow('up to 30 guests');
  });
});

describe('BookingsService.getCalendar', () => {
  beforeAll(() => jest.useFakeTimers().setSystemTime(ist('2026-12-01', 8)));
  afterAll(() => jest.useRealTimers());

  it('marks day and night slots separately in India time', async () => {
    const svc = makeService({
      bookings: [
        { checkIn: ist('2026-12-02', 10), checkOut: ist('2026-12-02', 22) }, // day slot only
        { checkIn: ist('2026-12-03', 10), checkOut: ist('2026-12-04', 10) }, // full 24h
      ],
    });
    const cal = await svc.getCalendar('f1', '2026-12-02', 3);
    const [d2, d3, d4] = cal.days;
    expect(d2).toMatchObject({ date: '2026-12-02', day: 'booked', night: 'free', status: 'partial' });
    expect(d3).toMatchObject({ date: '2026-12-03', day: 'booked', night: 'booked', status: 'full' });
    expect(d4).toMatchObject({ date: '2026-12-04', status: 'free' });
  });

  it('includes weekend rates and overrides per day', async () => {
    const svc = makeService({ overrides: [{ date: new Date('2026-12-07T00:00:00.000Z'), price12Hours: 5000, price24Hours: null }] });
    const cal = await svc.getCalendar('f1', '2026-12-05', 3);
    expect(cal.days[0]).toMatchObject({ date: '2026-12-05', isWeekend: true, price12Hours: 14000 });
    expect(cal.days[2]).toMatchObject({ date: '2026-12-07', isWeekend: false, price12Hours: 5000, price24Hours: 18000, priceOverridden: true });
  });

  it('treats slots that already started as unavailable', async () => {
    jest.setSystemTime(ist('2026-12-02', 12));
    const cal = await makeService().getCalendar('f1', '2026-12-02', 1);
    expect(cal.days[0]).toMatchObject({ day: 'booked', night: 'free', status: 'partial' });
  });
});

describe('BookingsService.getOpenDays', () => {
  beforeAll(() => jest.useFakeTimers().setSystemTime(ist('2026-12-01', 8)));
  afterAll(() => jest.useRealTimers());

  it('reports day/night availability per farmhouse in one call', async () => {
    const prisma: any = {
      booking: {
        findMany: jest.fn().mockResolvedValue([
          { farmhouseId: 'a', checkIn: ist('2026-12-05', 10), checkOut: ist('2026-12-05', 22) },
          { farmhouseId: 'b', checkIn: ist('2026-12-05', 10), checkOut: ist('2026-12-06', 10) },
        ]),
      },
      blockedDateRange: { findMany: jest.fn().mockResolvedValue([{ farmhouseId: 'c', startDate: ist('2026-12-06', 0), endDate: ist('2026-12-07', 0) }]) },
    };
    const svc = new BookingsService(prisma, {} as any, {} as any, {} as any);
    const out = await svc.getOpenDays(['a', 'b', 'c'], '2026-12-05', 2);
    expect(out.a[0]).toEqual({ date: '2026-12-05', day: false, night: true });
    expect(out.b[0]).toEqual({ date: '2026-12-05', day: false, night: false });
    expect(out.c[0]).toEqual({ date: '2026-12-05', day: true, night: false }); // blocked from midnight Dec 6
    expect(out.c[1]).toEqual({ date: '2026-12-06', day: false, night: false });
  });
});
