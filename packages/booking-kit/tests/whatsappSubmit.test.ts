import { describe, expect, it, vi } from 'vitest';
import {
  buildWhatsAppBookingMessage,
  createWhatsAppSubmitAdapter,
} from '../src/adapters/whatsappSubmit.js';
import type { BookingDraft } from '../src/core/types.js';

const SAMPLE_DRAFT: BookingDraft = {
  slot: {
    id: '2026-12-08-slot-600',
    dateKey: '2026-12-08',
    fullDateLabel: 'martes 8 de diciembre',
    startMin: 600,
    endMin: 630,
    startLabel: '10:00',
    endLabel: '10:30',
    scheduleAt: '2026-12-08T10:00:00-03:00',
    timezone: 'America/Santiago',
  },
  items: [
    {
      id: 'svc-1',
      name: 'Evaluación Inicial',
      quantity: 2,
      durationMinutes: 45,
      durationLabel: '45 min',
      unitPrice: 25_000,
      currency: 'CLP',
    },
  ],
  totalDurationMinutes: 90,
  pricing: {
    currency: 'CLP',
    subtotal: 50_000,
    discountTotal: 5_000,
    total: 45_000,
    couponCode: 'WELCOME10',
    couponFallbackPending: false,
    benefitLabel: 'Cupón WELCOME10',
  },
  customer: {
    name: 'Sofía Pérez',
    notes: 'Preferencia primer piso',
  },
};

describe('whatsappSubmit adapter', () => {
  it('construye mensaje multi-servicio neutro sin marca hardcodeada', () => {
    const msg = buildWhatsAppBookingMessage(SAMPLE_DRAFT);
    expect(msg).toContain('¡Hola! Soy Sofía Pérez');
    expect(msg).not.toContain('Anami');
    expect(msg).toContain('• Servicios (2 sesiones · 90 min total):');
    expect(msg).toContain('  - 2× Evaluación Inicial (45 min)');
    expect(msg).toContain('• Beneficio aplicado: Cupón WELCOME10 (-$5.000)');
    expect(msg).toContain('• Total estimado: $45.000');
  });

  it('incluye cupón pendiente cuando está en fallback y genera href válido', () => {
    const onOpenUrl = vi.fn();
    const adapter = createWhatsAppSubmitAdapter({
      phone: '+56 9 1234 5678',
      businessName: 'Clínica Norte',
      onOpenUrl,
    });

    const fallbackDraft: BookingDraft = {
      ...SAMPLE_DRAFT,
      pricing: {
        currency: 'CLP',
        subtotal: 50_000,
        discountTotal: 0,
        total: 50_000,
        couponCode: 'MANUAL10',
        couponFallbackPending: true,
        benefitLabel: null,
      },
    };

    const href = adapter.getHref?.(fallbackDraft);
    expect(href).toMatch(/^https:\/\/wa\.me\/56912345678\?text=/);
    const decoded = decodeURIComponent(href!.split('?text=')[1] ?? '');
    expect(decoded).toContain('¡Hola Clínica Norte!');
    expect(decoded).toContain('• Código de descuento a validar: MANUAL10');

    const res = adapter.submit(fallbackDraft);
    expect(onOpenUrl).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ ok: true, redirectUrl: href });
  });

  it('retorna null / error si no hay teléfono válido configurado', () => {
    const adapter = createWhatsAppSubmitAdapter({ phone: '' });
    expect(adapter.getHref?.(SAMPLE_DRAFT)).toBeNull();
    expect(adapter.getGeneralContactHref?.()).toBeNull();
    expect(adapter.submit(SAMPLE_DRAFT)).toMatchObject({ ok: false });
  });

  it('en modo GENERAL ignora calendarContactPhone y siempre usa el teléfono general del negocio', () => {
    const adapter = createWhatsAppSubmitAdapter({
      phone: '+56 9 1111 1111',
      whatsappMode: 'GENERAL',
      businessName: 'Clínica Brisa',
    });

    const multiDraft: BookingDraft = {
      ...SAMPLE_DRAFT,
      calendarId: 'cal-2',
      calendarLabel: 'Dr. Nicolás Herrera',
      calendarContactPhone: '+56 9 9999 8888',
    };

    const href = adapter.getHref?.(multiDraft);
    expect(href).toMatch(/^https:\/\/wa\.me\/56911111111\?text=/);
    const decoded = decodeURIComponent(href!.split('?text=')[1] ?? '');
    expect(decoded).toContain('• Profesional: Dr. Nicolás Herrera');
  });

  it('en modo PER_CALENDAR usa calendarContactPhone si es válido y hace fallback obligatorio al general si falta', () => {
    const adapter = createWhatsAppSubmitAdapter({
      phone: '+56 9 1111 1111',
      whatsappMode: 'PER_CALENDAR',
      businessName: 'Clínica Brisa',
    });

    const withPhone: BookingDraft = {
      ...SAMPLE_DRAFT,
      calendarId: 'cal-1',
      calendarLabel: 'Dra. Sofía Morales',
      calendarContactPhone: '+56 9 7777 6666',
    };
    expect(adapter.getHref?.(withPhone)).toMatch(/^https:\/\/wa\.me\/56977776666\?text=/);

    const withoutPhone: BookingDraft = {
      ...SAMPLE_DRAFT,
      calendarId: 'cal-2',
      calendarLabel: 'Dr. Nicolás Herrera',
      calendarContactPhone: null,
    };
    expect(adapter.getHref?.(withoutPhone)).toMatch(/^https:\/\/wa\.me\/56911111111\?text=/);

    // El contacto general siempre apunta al teléfono general del negocio
    expect(adapter.getGeneralContactHref?.()).toMatch(/^https:\/\/wa\.me\/56911111111\?text=/);
  });
});
