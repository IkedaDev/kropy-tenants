import { describe, expect, it } from 'vitest';
import {
  createDemoAvailabilitySource,
  createDemoOffersPreset,
} from '../src/adapters/demoPreset.js';
import type { BookingServiceItem } from '../src/core/types.js';

const DEMO_SERVICES: BookingServiceItem[] = [
  {
    id: 'svc-1',
    name: 'Consulta General',
    duration: '30 min',
    durationMinutes: 30,
    basePrice: 28_000,
    currency: 'CLP',
  },
  {
    id: 'svc-2',
    name: 'Control Preventivo',
    duration: '45 min',
    durationMinutes: 45,
    basePrice: 32_000,
    currency: 'CLP',
  },
];

describe('demoPreset adapters', () => {
  it('createDemoAvailabilitySource genera disponibilidad realista sin red', async () => {
    const source = createDemoAvailabilitySource({ timezone: 'America/Santiago' });
    const data = await source.fetchWeek({
      from: '2026-12-07',
      to: '2026-12-13',
    });

    expect(data.timezone).toBe('America/Santiago');
    expect(data.slotIntervalMinutes).toBe(30);
    expect(data.workingHours.sun).toEqual([]);
    expect(data.workingHours.mon?.length).toBeGreaterThan(0);
    expect(data.busyBlocks.length).toBeGreaterThan(0);
  });

  it('createDemoOffersPreset expone 1 promo automática, 1 Happy Hour y evalúa cupón DEMO', async () => {
    const preset = createDemoOffersPreset({
      services: DEMO_SERVICES,
      timezone: 'America/Santiago',
    });

    expect(preset.couponCode).toBe('DEMO');
    expect(preset.offers).toHaveLength(2);
    expect(preset.offers.some((o) => !o.conditions?.schedule)).toBe(true);
    expect(preset.offers.some((o) => Boolean(o.conditions?.schedule))).toBe(true);

    const applied = await preset.quoteEvaluator({
      lines: [
        { item_id: 'svc-1', quantity: 1 },
        { item_id: 'svc-2', quantity: 1 },
      ],
      coupon_code: 'demo',
    });
    expect(applied.coupon_applied).toBe(true);
    expect(applied.coupon_code).toBe('DEMO');
    expect(applied.quote?.subtotal).toBe(60_000);
    expect(applied.quote?.discount_total).toBe(9_000); // 15%
    expect(applied.quote?.final_total).toBe(51_000);

    const rejected = await preset.quoteEvaluator({
      lines: [{ item_id: 'svc-1', quantity: 1 }],
      coupon_code: 'OTRO',
    });
    expect(rejected.coupon_applied).toBe(false);
    expect(rejected.message).toContain('DEMO');
  });
});
