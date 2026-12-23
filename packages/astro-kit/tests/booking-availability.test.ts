import { describe, expect, it, vi } from 'vitest';
import { IkedaApiError, type Calendar, type PublicCalendarSchedule } from '@ikedadev/sdk';
import {
  handleBookingAvailabilityRequest,
  type BookingAvailabilityClient,
} from '../src/booking-availability.js';

const PUBLIC_CALENDAR: Calendar = {
  id: '11111111-1111-4111-8111-111111111111',
  tenant_id: 'tenant-1',
  name: 'Agenda Principal',
  timezone: 'America/Santiago',
  allow_overlaps: false,
  is_public: true,
  working_hours: {
    mon: [{ start: '09:00', end: '13:00' }],
  },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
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
  it('resuelve calendario público por defecto y transforma al contrato PublicScheduleData', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listCalendars: vi.fn(async () => [
          { ...PUBLIC_CALENDAR, id: '22222222-2222-4222-8222-222222222222', is_public: false },
          PUBLIC_CALENDAR,
        ]),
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
      PUBLIC_CALENDAR.id,
      { from: '2026-12-07', to: '2026-12-13', slotDurationMinutes: 30 },
    );
  });

  it('responde 404 NO_PUBLIC_CALENDAR cuando listCalendars no devuelve ningún calendario is_public', async () => {
    const client: BookingAvailabilityClient = {
      events: {
        listCalendars: vi.fn(async () => [
          { ...PUBLIC_CALENDAR, is_public: false },
        ]),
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
        listCalendars: vi.fn(async () => {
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

  it('rechaza rangos inválidos o métodos distintos de GET con 400 / 405', async () => {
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
  });
});
