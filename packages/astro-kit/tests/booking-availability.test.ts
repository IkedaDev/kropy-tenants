import { describe, expect, it, vi } from 'vitest';
import {
  IkedaApiError,
  type PublicCalendarSchedule,
  type PublicWebCalendar,
} from '@ikedadev/sdk';
import {
  handleBookingAvailabilityRequest,
  type BookingAvailabilityClient,
} from '../src/booking-availability.js';

const PUBLIC_CALENDAR_1: PublicWebCalendar = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Agenda Dra. Sofía',
  public_label: 'Dra. Sofía Morales',
  timezone: 'America/Santiago',
  slot_interval_minutes: 30,
  contact_phone: '+56911111111',
  display_order: 0,
};

const PUBLIC_CALENDAR_2: PublicWebCalendar = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Agenda Dr. Nicolás',
  public_label: 'Dr. Nicolás Herrera',
  timezone: 'America/Santiago',
  slot_interval_minutes: 45,
  contact_phone: null,
  display_order: 1,
};

const SAMPLE_SCHEDULE: PublicCalendarSchedule = {
  timezone: 'America/Santiago',
  working_hours: {
    mon: [{ start: '09:00', end: '13:00' }],
  },
  busy_blocks: [
    { starts_at: '2026-12-07T14:00:00Z', ends_at: '2026-12-07T15:00:00Z' },
  ],
  available_slots: [],
};

describe('handleBookingAvailabilityRequest', () => {
  it('resuelve el primer calendario público web vía listPublicCalendars cuando no llega calendarId', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listPublicCalendars: vi.fn(async () => ({
          notModified: false as const,
          data: {
            whatsapp_mode: 'GENERAL' as const,
            calendars: [PUBLIC_CALENDAR_1, PUBLIC_CALENDAR_2],
          },
        })),
        getPublicCalendarSchedule: vi.fn(async () => SAMPLE_SCHEDULE),
      },
    };

    const req = new Request(
      'https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13',
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(client, req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const body = await res.json();
    expect(body).toEqual({
      success: true,
      data: {
        timezone: 'America/Santiago',
        slotIntervalMinutes: 30,
        workingHours: {
          mon: [{ start: '09:00', end: '13:00' }],
        },
        busyBlocks: [
          { start: '2026-12-07T14:00:00Z', end: '2026-12-07T15:00:00Z' },
        ],
      },
    });
    expect(client.events.getPublicCalendarSchedule).toHaveBeenCalledWith(
      PUBLIC_CALENDAR_1.id,
      { from: '2026-12-07', to: '2026-12-13', slotDurationMinutes: 30 },
    );
  });

  it('permite consultar un calendarId explícito que pertenece a listPublicCalendars() del tenant', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listPublicCalendars: vi.fn(async () => ({
          notModified: false as const,
          data: {
            whatsapp_mode: 'PER_CALENDAR' as const,
            calendars: [PUBLIC_CALENDAR_1, PUBLIC_CALENDAR_2],
          },
        })),
        getPublicCalendarSchedule: vi.fn(async () => SAMPLE_SCHEDULE),
      },
    };

    const req = new Request(
      `https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13&calendarId=${PUBLIC_CALENDAR_2.id}`,
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(client, req);
    expect(res.status).toBe(200);
    expect(client.events.getPublicCalendarSchedule).toHaveBeenCalledWith(
      PUBLIC_CALENDAR_2.id,
      { from: '2026-12-07', to: '2026-12-13', slotDurationMinutes: 45 },
    );
  });

  it('bloquea con 404 NO_PUBLIC_CALENDAR sin invocar getPublicCalendarSchedule si calendarId no está en listPublicCalendars() del tenant', async () => {
    const foreignCalendarId = '99999999-9999-4999-8999-999999999999';
    const client: BookingAvailabilityClient = {
      events: {
        listPublicCalendars: vi.fn(async () => ({
          notModified: false as const,
          data: {
            whatsapp_mode: 'GENERAL' as const,
            calendars: [PUBLIC_CALENDAR_1],
          },
        })),
        getPublicCalendarSchedule: vi.fn(),
      },
    };

    const req = new Request(
      `https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13&calendarId=${foreignCalendarId}`,
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(client, req);
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await res.json()).toMatchObject({
      success: false,
      code: 'NO_PUBLIC_CALENDAR',
    });
    expect(client.events.getPublicCalendarSchedule).not.toHaveBeenCalled();
  });

  it('responde 404 NO_PUBLIC_CALENDAR cuando listPublicCalendars devuelve lista vacía', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listPublicCalendars: vi.fn(async () => ({
          notModified: false as const,
          data: {
            whatsapp_mode: 'GENERAL' as const,
            calendars: [],
          },
        })),
        getPublicCalendarSchedule: vi.fn(),
      },
    };

    const req = new Request(
      'https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13',
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(client, req);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      code: 'NO_PUBLIC_CALENDAR',
    });
    expect(client.events.getPublicCalendarSchedule).not.toHaveBeenCalled();
  });

  it('responde 403 MODULE_DISABLED limpiamente cuando events está deshabilitado', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listPublicCalendars: vi.fn(async () => {
          throw new IkedaApiError({
            status: 403,
            code: 'MODULE_DISABLED',
            message: 'Module disabled',
          });
        }),
        getPublicCalendarSchedule: vi.fn(),
      },
    };

    const req = new Request(
      'https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13',
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(client, req);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      success: false,
      code: 'MODULE_DISABLED',
    });
  });

  it('responde 503 UNCONFIGURED sin llamadas externas cuando client es null', async () => {
    const req = new Request(
      'https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13',
      { method: 'GET' },
    );

    const res = await handleBookingAvailabilityRequest(null, req);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      success: false,
      code: 'UNCONFIGURED',
    });
  });

  it('rechaza rangos inválidos, UUID inválido o métodos distintos de GET con 400 / 405', async () => {
    const postRes = await handleBookingAvailabilityRequest(
      null,
      new Request('https://example.com/api/booking/availability', { method: 'POST' }),
    );
    expect(postRes.status).toBe(405);

    const badRangeRes = await handleBookingAvailabilityRequest(
      null,
      new Request('https://example.com/api/booking/availability?from=2026-12-01&to=2027-02-01'),
    );
    expect(badRangeRes.status).toBe(400);

    const badUuidRes = await handleBookingAvailabilityRequest(
      null,
      new Request(
        'https://example.com/api/booking/availability?from=2026-12-07&to=2026-12-13&calendarId=not-a-uuid',
      ),
    );
    expect(badUuidRes.status).toBe(400);
  });
});
