import { describe, expect, it } from 'vitest';
import type { PublicActiveOffer } from '@ikedadev/sdk';
import {
  evaluateServiceOffersAt,
  formatMoneyAmount,
  getServiceCardOfferBadge,
} from '../src/core/offers.js';
import type { BookingServiceItem } from '../src/core/types.js';

const SERVICE: BookingServiceItem = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Sesión Terapéutica',
  duration: '60 min',
  durationMinutes: 60,
  basePrice: 30_000,
  currency: 'CLP',
  categoryId: 'cat-1',
};

const HAPPY_HOUR_OFFER: PublicActiveOffer = {
  id: 'offer-hh',
  name: 'Mañanas Tranquilas',
  description: null,
  discount_type: 'PERCENTAGE_BPS',
  discount_value: 2000, // 20%
  currency: 'CLP',
  min_subtotal_amount: 0,
  max_discount_amount: null,
  starts_at: '2026-01-01T00:00:00Z',
  ends_at: '2027-01-01T00:00:00Z',
  priority: 10,
  is_stackable: false,
  conditions_version: 1,
  updated_at: '2026-01-01T00:00:00Z',
  conditions: {
    schedule: {
      timezone: 'America/Santiago',
      windows: [{ days: [1, 2, 3], start: '09:00', end: '12:00' }],
    },
  },
  targets: [{ id: 'target-all', scope_type: 'ALL', target_id: null }],
};

describe('offers', () => {
  it('evalúa Happy Hour contra scheduleAt (hora de la cita) y no contra now', () => {
    const nowEvening = new Date('2026-12-07T22:00:00-03:00');
    const slotInWindow = new Date('2026-12-08T10:00:00-03:00'); // Martes 10:00
    const slotOutWindow = new Date('2026-12-08T16:00:00-03:00'); // Martes 16:00

    const inRes = evaluateServiceOffersAt(SERVICE, [HAPPY_HOUR_OFFER], {
      now: nowEvening,
      scheduleAt: slotInWindow,
    });
    expect(inRes.isHappyHour).toBe(true);
    expect(inRes.discountAmount).toBe(6_000);
    expect(inRes.finalPrice).toBe(24_000);

    const outRes = evaluateServiceOffersAt(SERVICE, [HAPPY_HOUR_OFFER], {
      now: nowEvening,
      scheduleAt: slotOutWindow,
    });
    expect(outRes.discountAmount).toBe(0);
    expect(outRes.finalPrice).toBe(30_000);
  });

  it('resuelve badge de Happy Hour para tarjeta de servicio', () => {
    const badge = getServiceCardOfferBadge(
      SERVICE,
      [HAPPY_HOUR_OFFER],
      new Date('2026-12-07T12:00:00-03:00'),
    );
    expect(badge).toEqual({
      kind: 'happy_hour',
      offerName: 'Mañanas Tranquilas',
      discountLabel: '20% dcto',
      scheduleLabel: 'Lun a Mié 09:00–12:00',
    });
  });

  it('formatea montos en CLP y otras monedas según locale', () => {
    expect(formatMoneyAmount(30_000, 'CLP', 'es-CL')).toBe('$30.000');
    expect(formatMoneyAmount(50, 'USD', 'en-US')).toContain('50');
  });
});
