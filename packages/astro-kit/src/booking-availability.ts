import {
  IkedaApiError,
  isModuleDisabledError,
  type IkedaClient,
  type PublicCalendarSchedule,
  type PublicWebCalendar,
} from '@ikedadev/sdk';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_RANGE_DAYS = 31;
const MIN_SLOT_DURATION = 15;
const MAX_SLOT_DURATION = 120;
const DEFAULT_TIMEZONE = 'America/Santiago';

export const AVAILABILITY_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export interface BookingAvailabilityClient {
  events: Pick<IkedaClient['events'], 'listPublicCalendars' | 'getPublicCalendarSchedule'>;
}

export interface BookingAvailabilityOptions {
  /** Optional default calendar UUID if query param `calendarId` is omitted. */
  defaultCalendarId?: string | null;
  /** Default slot interval in minutes if query param `slotDurationMinutes` is omitted. */
  defaultSlotDurationMinutes?: number;
  /** Fallback IANA timezone if upstream omits `timezone`. */
  defaultTimezone?: string;
}

export interface NormalizedAvailabilitySchedule {
  timezone: string;
  slotIntervalMinutes: number;
  workingHours: Record<string, Array<{ start: string; end: string }>>;
  busyBlocks: Array<{ start: string; end: string }>;
}

export type BookingAvailabilityResponse =
  | {
      success: true;
      data: NormalizedAvailabilitySchedule;
    }
  | {
      success: false;
      code: string;
      message: string;
    };

function jsonResponse(body: BookingAvailabilityResponse, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: AVAILABILITY_SECURITY_HEADERS,
  });
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  if (!DATE_KEY_REGEX.test(dateKey)) return null;
  const parts = dateKey.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

function normalizeWorkingHours(
  raw: PublicCalendarSchedule['working_hours'],
): Record<string, Array<{ start: string; end: string }>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, Array<{ start: string; end: string }>> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!Array.isArray(value)) continue;
    const ranges: Array<{ start: string; end: string }> = [];
    for (const item of value) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as { start?: unknown }).start === 'string' &&
        typeof (item as { end?: unknown }).end === 'string'
      ) {
        ranges.push({
          start: (item as { start: string }).start,
          end: (item as { end: string }).end,
        });
      }
    }
    out[key] = ranges;
  }
  return out;
}

function logUpstreamError(
  stage: 'events.listPublicCalendars' | 'events.getPublicCalendarSchedule',
  error: unknown,
): void {
  if (error instanceof IkedaApiError) {
    console.error(`[booking-availability] Upstream error in ${stage}`, {
      stage,
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return;
  }

  console.error(`[booking-availability] Unexpected error in ${stage}`, {
    stage,
    message: error instanceof Error ? error.message : String(error),
  });
}

/**
 * Pure, injectable public availability handler for Astro SSR endpoints
 * and Cloudflare Workers (`GET /api/booking/availability`).
 *
 * Security invariants:
 * - Zero `import.meta.env` or global state inside `@kropy/astro-kit`.
 * - Never leaks credentials or private event PII; only exposes zero-PII
 *   `timezone`, `slotIntervalMinutes`, `workingHours` and `busyBlocks`.
 * - Degrades cleanly on `403 MODULE_DISABLED`, missing public calendar (`404 NO_PUBLIC_CALENDAR`),
 *   or unconfigured credentials (`503 UNCONFIGURED`) without throwing unhandled 500s.
 * - Always emits `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
 */
export async function handleBookingAvailabilityRequest(
  client: BookingAvailabilityClient | null,
  request: Request,
  options: BookingAvailabilityOptions = {},
): Promise<Response> {
  if (request.method.toUpperCase() !== 'GET') {
    return jsonResponse(
      {
        success: false,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Método no permitido. Usa GET.',
      },
      405,
    );
  }

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return jsonResponse(
      {
        success: false,
        code: 'INVALID_URL',
        message: 'La URL de la solicitud no es válida.',
      },
      400,
    );
  }

  const from = url.searchParams.get('from')?.trim() ?? '';
  const to = url.searchParams.get('to')?.trim() ?? '';
  const fromMs = parseDateKeyUtcMs(from);
  const toMs = parseDateKeyUtcMs(to);

  if (fromMs === null || toMs === null) {
    return jsonResponse(
      {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Los parámetros `from` y `to` deben tener formato YYYY-MM-DD válido.',
      },
      400,
    );
  }

  const diffDays = Math.round((toMs - fromMs) / 86_400_000);
  if (diffDays < 0 || diffDays > MAX_RANGE_DAYS) {
    return jsonResponse(
      {
        success: false,
        code: 'VALIDATION_ERROR',
        message: `El rango entre \`from\` y \`to\` debe ser entre 0 y ${MAX_RANGE_DAYS} días.`,
      },
      400,
    );
  }

  const rawCalendarId =
    url.searchParams.get('calendarId')?.trim() ||
    options.defaultCalendarId?.trim() ||
    '';

  if (rawCalendarId && !UUID_REGEX.test(rawCalendarId)) {
    return jsonResponse(
      {
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'El parámetro `calendarId` debe ser un UUID válido.',
      },
      400,
    );
  }

  const rawSlotDuration = url.searchParams.get('slotDurationMinutes')?.trim();
  let slotDurationMinutes = options.defaultSlotDurationMinutes ?? 30;
  if (rawSlotDuration) {
    const parsedSlot = Number(rawSlotDuration);
    if (
      !Number.isInteger(parsedSlot) ||
      parsedSlot < MIN_SLOT_DURATION ||
      parsedSlot > MAX_SLOT_DURATION
    ) {
      return jsonResponse(
        {
          success: false,
          code: 'VALIDATION_ERROR',
          message: `El parámetro \`slotDurationMinutes\` debe ser un entero entre ${MIN_SLOT_DURATION} y ${MAX_SLOT_DURATION}.`,
        },
        400,
      );
    }
    slotDurationMinutes = parsedSlot;
  }

  if (!client) {
    return jsonResponse(
      {
        success: false,
        code: 'UNCONFIGURED',
        message: 'La agenda en línea no está configurada en este entorno.',
      },
      503,
    );
  }

  let publicCalendars: PublicWebCalendar[] = [];
  try {
    const res = await client.events.listPublicCalendars();
    publicCalendars =
      !res.notModified && res.data && Array.isArray(res.data.calendars)
        ? res.data.calendars
        : [];
  } catch (error) {
    logUpstreamError('events.listPublicCalendars', error);
    if (isModuleDisabledError(error)) {
      return jsonResponse(
        {
          success: false,
          code: 'MODULE_DISABLED',
          message: 'El módulo de agenda no está habilitado para este sitio.',
        },
        403,
      );
    }
    return jsonResponse(
      {
        success: false,
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'No fue posible consultar la disponibilidad en este momento.',
      },
      503,
    );
  }

  // Strict tenant isolation: even when `?calendarId=<uuid>` is explicitly passed,
  // it MUST be present in this tenant's `listPublicCalendars()` response
  // (`is_public = true AND is_web_default = true`).
  const matchedCalendar = rawCalendarId
    ? publicCalendars.find(
        (cal) => cal.id.toLowerCase() === rawCalendarId.toLowerCase(),
      ) ?? null
    : publicCalendars[0] ?? null;

  if (!matchedCalendar) {
    return jsonResponse(
      {
        success: false,
        code: 'NO_PUBLIC_CALENDAR',
        message: rawCalendarId
          ? 'El calendario solicitado no está disponible.'
          : 'No hay un calendario público disponible en este momento.',
      },
      404,
    );
  }

  const resolvedCalendarId = matchedCalendar.id;
  const fallbackTimezone =
    matchedCalendar.timezone || options.defaultTimezone || DEFAULT_TIMEZONE;
  if (!rawSlotDuration && !options.defaultSlotDurationMinutes) {
    const calInterval = matchedCalendar.slot_interval_minutes;
    if (
      Number.isInteger(calInterval) &&
      calInterval >= MIN_SLOT_DURATION &&
      calInterval <= MAX_SLOT_DURATION
    ) {
      slotDurationMinutes = calInterval;
    }
  }

  try {
    const schedule = await client.events.getPublicCalendarSchedule(resolvedCalendarId, {
      from,
      to,
      slotDurationMinutes,
    });

    const workingHours = normalizeWorkingHours(schedule.working_hours);

    const busyBlocks = Array.isArray(schedule.busy_blocks)
      ? schedule.busy_blocks
          .filter(
            (b) =>
              b &&
              typeof b.starts_at === 'string' &&
              typeof b.ends_at === 'string',
          )
          .map((b) => ({
            start: b.starts_at,
            end: b.ends_at,
          }))
      : [];

    return jsonResponse({
      success: true,
      data: {
        timezone: schedule.timezone || fallbackTimezone,
        slotIntervalMinutes: slotDurationMinutes,
        workingHours,
        busyBlocks,
      },
    });
  } catch (error) {
    logUpstreamError('events.getPublicCalendarSchedule', error);

    if (isModuleDisabledError(error)) {
      return jsonResponse(
        {
          success: false,
          code: 'MODULE_DISABLED',
          message: 'El módulo de agenda no está habilitado para este sitio.',
        },
        403,
      );
    }

    if (error instanceof IkedaApiError && error.status === 404) {
      return jsonResponse(
        {
          success: false,
          code: 'NO_PUBLIC_CALENDAR',
          message: 'El calendario solicitado no está disponible.',
        },
        404,
      );
    }

    return jsonResponse(
      {
        success: false,
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'No fue posible consultar la disponibilidad en este momento.',
      },
      503,
    );
  }
}
