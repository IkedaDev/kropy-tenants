// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  useBookingFlow,
  type AvailabilityQuery,
  type AvailabilitySource,
  type BookingDraft,
  type BookingServiceItem,
  type PublicScheduleData,
  type UseBookingFlowOptions,
  type UseBookingFlowResult,
} from '../src/headless.js';
import { BookingWidget } from '../src/ui/BookingWidget.js';

// Habilitar entorno `act` para React 19
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_SCHEDULE: PublicScheduleData = {
  timezone: 'America/Santiago',
  slotIntervalMinutes: 30,
  workingHours: {
    '1': [{ start: '09:00', end: '11:00' }],
    '2': [{ start: '09:00', end: '11:00' }],
  },
  busyBlocks: [],
};

const SERVICES: BookingServiceItem[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Servicio A',
    duration: '60 min',
    durationMinutes: 60,
    basePrice: 25_000,
    currency: 'CLP',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Servicio B',
    duration: '45 min',
    durationMinutes: 45,
    basePrice: 18_000,
    currency: 'CLP',
  },
];

const FIXED_NOW = new Date('2026-12-07T08:00:00-03:00'); // Lunes 08:00 CLT

let mountedContainer: HTMLDivElement | null = null;
let mountedRoot: Root | null = null;

afterEach(async () => {
  if (mountedRoot) {
    await act(async () => {
      mountedRoot!.unmount();
    });
    mountedRoot = null;
  }
  if (mountedContainer) {
    mountedContainer.remove();
    mountedContainer = null;
  }
});

async function mountHook(initialOptions: UseBookingFlowOptions) {
  let latest!: UseBookingFlowResult;

  const Harness: React.FC<{ opts: UseBookingFlowOptions }> = ({ opts }) => {
    latest = useBookingFlow(opts);
    return null;
  };

  mountedContainer = document.createElement('div');
  document.body.appendChild(mountedContainer);
  mountedRoot = createRoot(mountedContainer);

  await act(async () => {
    mountedRoot!.render(<Harness opts={initialOptions} />);
  });

  return {
    get current() {
      return latest;
    },
    async rerender(nextOptions: UseBookingFlowOptions) {
      await act(async () => {
        mountedRoot!.render(<Harness opts={nextOptions} />);
      });
    },
  };
}

describe('useBookingFlow', () => {
  it('desactiva ofertas y cupones sin hacer llamadas de red cuando no se pasa offersQuoteUrl', async () => {
    const quoteFetch = vi.fn();
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async () => SAMPLE_SCHEDULE),
    };

    const hook = await mountHook({
      availabilitySource: source,
      services: SERVICES,
      enableOffers: false,
      initialNow: FIXED_NOW,
      clockRefreshMs: 0,
      readServiceFromUrlParam: false,
      quoteFetchImpl: quoteFetch as unknown as typeof globalThis.fetch,
    });

    expect(hook.current.offersEnabled).toBe(false);
    expect(hook.current.couponEnabled).toBe(false);

    await act(async () => {
      await hook.current.applyCoupon('PROMO10');
    });
    expect(quoteFetch).not.toHaveBeenCalled();
    expect(hook.current.couponState.status).toBe('idle');
  });

  it('recarga disponibilidad y limpia selectedSlot al cambiar calendarId o resourceId', async () => {
    const queries: AvailabilityQuery[] = [];
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async (q: AvailabilityQuery) => {
        queries.push(q);
        return SAMPLE_SCHEDULE;
      }),
    };

    const baseOpts: UseBookingFlowOptions = {
      availabilitySource: source,
      services: SERVICES,
      calendarId: 'cal-1',
      resourceId: 'pro-1',
      initialNow: FIXED_NOW,
      clockRefreshMs: 0,
      readServiceFromUrlParam: false,
    };

    const hook = await mountHook(baseOpts);
    expect(queries).toHaveLength(1);
    expect(queries[0]!.calendarId).toBe('cal-1');
    expect(queries[0]!.resourceId).toBe('pro-1');

    // Seleccionar un slot del lunes
    const monday = hook.current.model!.days[0]!;
    const firstSlot = hook.current.activeDaySlots[0]!;
    await act(async () => {
      hook.current.selectSlot(monday, firstSlot);
    });
    expect(hook.current.selectedSlot).not.toBeNull();

    // Cambiar resourceId debe limpiar slot y recargar disponibilidad
    await hook.rerender({ ...baseOpts, resourceId: 'pro-2' });
    expect(queries).toHaveLength(2);
    expect(queries[1]!.resourceId).toBe('pro-2');
    expect(hook.current.selectedSlot).toBeNull();
  });

  it('allowMultipleServices: false reemplaza el servicio actual con cantidad fija 1', async () => {
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async () => SAMPLE_SCHEDULE),
    };

    const hook = await mountHook({
      availabilitySource: source,
      services: SERVICES,
      allowMultipleServices: false,
      initialNow: FIXED_NOW,
      clockRefreshMs: 0,
      readServiceFromUrlParam: false,
    });

    expect(hook.current.selectedLines).toHaveLength(1);
    expect(hook.current.selectedLines[0]!.service.id).toBe(SERVICES[0]!.id);
    expect(hook.current.selectedLines[0]!.quantity).toBe(1);

    // Seleccionar el segundo servicio reemplaza al primero
    await act(async () => {
      hook.current.addService(SERVICES[1]!.id);
    });
    expect(hook.current.selectedLines).toHaveLength(1);
    expect(hook.current.selectedLines[0]!.service.id).toBe(SERVICES[1]!.id);
    expect(hook.current.selectedLines[0]!.quantity).toBe(1);

    // changeQuantity y removeService no alteran la selección en modo single
    await act(async () => {
      hook.current.changeQuantity(SERVICES[1]!.id, 2);
      hook.current.removeService(SERVICES[1]!.id);
    });
    expect(hook.current.selectedLines).toHaveLength(1);
    expect(hook.current.selectedLines[0]!.quantity).toBe(1);
  });

  it('mantiene submitError independiente de error de disponibilidad y entrega BookingDraft completo', async () => {
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async () => SAMPLE_SCHEDULE),
    };
    const capturedDrafts: BookingDraft[] = [];
    let shouldFail = true;

    const hook = await mountHook({
      availabilitySource: source,
      services: SERVICES,
      calendarId: 'cal-main',
      resourceId: 'staff-7',
      metadata: { branch: 'centro' },
      initialNow: FIXED_NOW,
      clockRefreshMs: 0,
      readServiceFromUrlParam: false,
      onSubmit: async (draft) => {
        capturedDrafts.push(draft);
        if (shouldFail) {
          return { ok: false, message: 'El bloque acaba de ser tomado.' };
        }
        return { ok: true };
      },
    });

    const monday = hook.current.model!.days[0]!;
    const firstSlot = hook.current.activeDaySlots[0]!;
    await act(async () => {
      hook.current.selectSlot(monday, firstSlot);
      hook.current.setCustomerField('name', 'Camila');
      hook.current.setCustomerField('notes', 'Primera visita');
    });

    await act(async () => {
      await hook.current.submit();
    });

    expect(hook.current.error).toBeNull();
    expect(hook.current.model).not.toBeNull();
    expect(hook.current.submitError).toBe('El bloque acaba de ser tomado.');
    expect(capturedDrafts[0]).toMatchObject({
      calendarId: 'cal-main',
      resourceId: 'staff-7',
      totalDurationMinutes: 60,
      customer: { name: 'Camila', notes: 'Primera visita' },
      metadata: { branch: 'centro' },
      slot: {
        dateKey: '2026-12-07',
        startLabel: '09:00',
        scheduleAt: '2026-12-07T09:00:00-03:00',
        timezone: 'America/Santiago',
      },
      pricing: {
        currency: 'CLP',
        subtotal: 25_000,
        discountTotal: 0,
        total: 25_000,
      },
    });

    // Reintentar con éxito limpia submitError
    shouldFail = false;
    await act(async () => {
      await hook.current.submit();
    });
    expect(hook.current.submitError).toBeNull();
  });

  it('BookingWidget oculta cupón y controles multi-servicio cuando se desactivan', async () => {
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async () => SAMPLE_SCHEDULE),
    };

    mountedContainer = document.createElement('div');
    document.body.appendChild(mountedContainer);
    mountedRoot = createRoot(mountedContainer);

    await act(async () => {
      mountedRoot!.render(
        <BookingWidget
          availabilitySource={source}
          services={SERVICES}
          enableOffers={false}
          allowMultipleServices={false}
          showNotes={false}
          initialNow={FIXED_NOW}
          clockRefreshMs={0}
          readServiceFromUrlParam={false}
        />,
      );
    });

    expect(mountedContainer.querySelector('.bk-coupon-mini')).toBeNull();
    expect(mountedContainer.querySelector('.bk-selected-services')).toBeNull();
    expect(mountedContainer.querySelector('.bk-qty-stepper')).toBeNull();
    expect(mountedContainer.querySelectorAll('.bk-cal-slot').length).toBeGreaterThan(0);
  });

  it('usa quoteEvaluator local sin hacer llamadas fetch cuando se inyecta', async () => {
    const quoteFetch = vi.fn();
    const source: AvailabilitySource = {
      fetchWeek: vi.fn(async () => SAMPLE_SCHEDULE),
    };
    const evaluator = vi.fn(async (payload) => ({
      ok: true,
      mode: 'live' as const,
      coupon_applied: payload.coupon_code === 'DEMO',
      coupon_code: payload.coupon_code === 'DEMO' ? 'DEMO' : null,
      message: 'Código DEMO aplicado.',
      quote: {
        item_id: SERVICES[0]!.id,
        variant_id: null,
        quantity: 1,
        unit_price: 25_000,
        currency: 'CLP',
        subtotal: 25_000,
        discount_total: 3_750,
        final_total: 21_250,
        schedule_at: payload.schedule_at ?? null,
        applied_offers: [
          {
            offer_id: 'demo-coupon',
            offer_type: 'COUPON' as const,
            name: 'Cupón DEMO',
            code: 'DEMO',
            discount_type: 'PERCENTAGE_BPS' as const,
            discount_value: 1500,
            discount_amount: 3_750,
          },
        ],
      },
    }));

    const hook = await mountHook({
      availabilitySource: source,
      services: SERVICES,
      quoteEvaluator: evaluator,
      initialNow: FIXED_NOW,
      clockRefreshMs: 0,
      readServiceFromUrlParam: false,
      quoteFetchImpl: quoteFetch as unknown as typeof globalThis.fetch,
    });

    expect(hook.current.couponEnabled).toBe(true);

    await act(async () => {
      await hook.current.applyCoupon('demo');
    });

    expect(quoteFetch).not.toHaveBeenCalled();
    expect(evaluator).toHaveBeenCalledTimes(1);
    expect(hook.current.couponState.status).toBe('applied');
    expect(hook.current.pricingSummary?.finalPrice).toBe(21_250);
  });
});
