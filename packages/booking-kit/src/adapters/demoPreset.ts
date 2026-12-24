import type { PublicActiveOffer } from '@ikedadev/sdk';
import { createDemoPublicOffers } from '@kropy/astro-kit/offers';
import type {
  AvailabilityQuery,
  AvailabilitySource,
  BookingServiceItem,
  PublicScheduleData,
  WorkingHoursMap,
} from '../core/types.js';
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  getWeekdayFromDateKey,
  resolveTimezone,
} from '../core/timezone.js';
import type {
  PublicQuoteRequestPayload,
  PublicQuoteResult,
} from '../core/quoteClient.js';
import type { OfferQuoteEvaluator } from '../hooks/useBookingFlow.js';

export interface DemoAvailabilitySourceOptions {
  timezone?: string;
  slotIntervalMinutes?: number;
  workingHours?: WorkingHoursMap;
}

const DEFAULT_DEMO_WORKING_HOURS: WorkingHoursMap = {
  mon: [
    { start: '09:00', end: '13:00' },
    { start: '14:30', end: '18:30' },
  ],
  tue: [
    { start: '09:00', end: '13:00' },
    { start: '14:30', end: '18:30' },
  ],
  wed: [
    { start: '09:00', end: '13:00' },
    { start: '14:30', end: '18:30' },
  ],
  thu: [
    { start: '09:00', end: '13:00' },
    { start: '14:30', end: '18:30' },
  ],
  fri: [
    { start: '09:00', end: '13:00' },
    { start: '14:30', end: '18:00' },
  ],
  sat: [{ start: '09:30', end: '13:30' }],
  sun: [],
};

/**
 * Crea un `AvailabilitySource` determinístico en memoria (0 llamadas HTTP)
 * pensado exclusivamente para vistas previas en modo demo sin `IKEDA_API_KEY`.
 */
export function createDemoAvailabilitySource(
  options: DemoAvailabilitySourceOptions = {},
): AvailabilitySource {
  const timezone = resolveTimezone(options.timezone ?? DEFAULT_TIMEZONE);
  const slotIntervalMinutes = options.slotIntervalMinutes ?? 30;
  const workingHours = options.workingHours ?? DEFAULT_DEMO_WORKING_HOURS;

  const buildSchedule = (
    query: Pick<AvailabilityQuery, 'from' | 'to' | 'calendarId'>,
  ): PublicScheduleData => {
    const busyBlocks: Array<{ date: string; start: string; end: string }> = [];

    // Deterministic variant index per calendarId so multi-collaborator demos show distinct availability
    let calendarVariant = 0;
    if (query.calendarId) {
      let hash = 0;
      for (let i = 0; i < query.calendarId.length; i += 1) {
        hash = (hash * 31 + query.calendarId.charCodeAt(i)) % 997;
      }
      calendarVariant = hash % 2;
    }

    // Genera bloques ocupados determinísticos a lo largo del rango `from..to`
    for (let offset = 0; offset < 14; offset += 1) {
      const dateKey = addDaysToDateKey(query.from, offset);
      if (dateKey > query.to) break;

      const weekday = getWeekdayFromDateKey(dateKey);
      if (weekday === 0) continue; // Domingo cerrado

      if (weekday === 6) {
        busyBlocks.push({
          date: dateKey,
          start: calendarVariant === 1 ? '11:30' : '10:30',
          end: calendarVariant === 1 ? '12:30' : '11:30',
        });
        continue;
      }

      const parity = (weekday + calendarVariant) % 2;
      if (parity === 1) {
        busyBlocks.push({ date: dateKey, start: '10:00', end: '11:00' });
        busyBlocks.push({ date: dateKey, start: '15:30', end: '16:30' });
      } else {
        busyBlocks.push({ date: dateKey, start: '11:30', end: '12:30' });
        busyBlocks.push({ date: dateKey, start: '16:00', end: '17:00' });
      }
    }

    return {
      timezone,
      slotIntervalMinutes,
      workingHours,
      busyBlocks,
    };
  };

  return {
    getCachedWeek(query) {
      return buildSchedule(query);
    },
    async fetchWeek(query) {
      return buildSchedule(query);
    },
  };
}

export interface DemoOffersPresetOptions {
  services: readonly BookingServiceItem[];
  timezone?: string;
  currency?: string;
  /** Código de cupón demo (default: `"DEMO"`). */
  couponCode?: string;
  /** Descuento del cupón en basis points (default: `1500` = 15%). */
  couponPercentBps?: number;
  /** Controla si el Happy Hour demo aplica a `ALL` (default) o solo a `ITEMS` (servicios). */
  happyHourTargetScope?: 'ALL' | 'ITEMS';
}

export interface DemoOffersPreset {
  offers: PublicActiveOffer[];
  quoteEvaluator: OfferQuoteEvaluator;
  couponCode: string;
}

/**
 * Crea un set estándar de ofertas + evaluador en memoria para modo demo:
 * - 1 promoción automática (10% OFF en el primer servicio).
 * - 1 promoción Happy Hour (15% OFF Lun–Vie 10:00–13:00).
 * - Cupón `DEMO` (15% OFF sobre el subtotal, case-insensitive).
 *
 * **SOLO para modo demo sin `IKEDA_API_KEY`**. Nunca instanciar en tenants productivos.
 */
export function createDemoOffersPreset(
  options: DemoOffersPresetOptions,
): DemoOffersPreset {
  const timezone = resolveTimezone(options.timezone ?? DEFAULT_TIMEZONE);
  const firstService = options.services[0];
  const currency = (
    options.currency ??
    firstService?.currency ??
    'CLP'
  ).toUpperCase();
  const couponCode = (options.couponCode ?? 'DEMO').trim().toUpperCase();
  const couponPercentBps = options.couponPercentBps ?? 1500;
  const couponPctLabel = Math.round(couponPercentBps / 100);

  const serviceById = new Map(
    options.services.map((svc) => [svc.id.toLowerCase(), svc]),
  );

  const offers: PublicActiveOffer[] = createDemoPublicOffers({
    items: options.services,
    timezone,
    currency,
    happyHourTargetScope: options.happyHourTargetScope ?? 'ALL',
  });

  const quoteEvaluator: OfferQuoteEvaluator = async (
    payload: PublicQuoteRequestPayload,
    signal?: AbortSignal,
  ): Promise<PublicQuoteResult> => {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const entered = payload.coupon_code.trim().toUpperCase();
    if (entered !== couponCode) {
      return {
        ok: true,
        mode: 'live',
        coupon_applied: false,
        coupon_code: null,
        message: `Código no válido en modo demo. Prueba con ${couponCode} (${couponPctLabel}% de descuento).`,
        quote: null,
      };
    }

    const lines =
      payload.lines && payload.lines.length > 0
        ? payload.lines
        : payload.item_id
          ? [{ item_id: payload.item_id, quantity: payload.quantity ?? 1 }]
          : [];

    let subtotal = 0;
    let totalQty = 0;
    let firstItemId = '';
    let firstUnitPrice = 0;

    for (const line of lines) {
      const svc = serviceById.get(line.item_id.toLowerCase());
      if (!svc) continue;
      const qty = Math.max(1, line.quantity ?? 1);
      if (!firstItemId) {
        firstItemId = svc.id;
        firstUnitPrice = svc.basePrice;
      }
      subtotal += svc.basePrice * qty;
      totalQty += qty;
    }

    const discountTotal = Math.floor((subtotal * couponPercentBps) / 10_000);
    const finalTotal = Math.max(0, subtotal - discountTotal);

    return {
      ok: true,
      mode: 'live',
      coupon_applied: true,
      coupon_code: couponCode,
      message: `Código ${couponCode} aplicado (${couponPctLabel}% dcto).`,
      quote: {
        item_id: firstItemId || firstService?.id || 'demo-item',
        variant_id: null,
        quantity: totalQty || 1,
        unit_price: firstUnitPrice,
        currency,
        subtotal,
        discount_total: discountTotal,
        final_total: finalTotal,
        schedule_at: payload.schedule_at ?? null,
        applied_offers: [
          {
            offer_id: 'demo-coupon-offer',
            offer_type: 'COUPON',
            name: `Cupón ${couponCode} (${couponPctLabel}% OFF)`,
            code: couponCode,
            discount_type: 'PERCENTAGE_BPS',
            discount_value: couponPercentBps,
            discount_amount: discountTotal,
          },
        ],
      },
    };
  };

  return {
    offers,
    quoteEvaluator,
    couponCode,
  };
}
