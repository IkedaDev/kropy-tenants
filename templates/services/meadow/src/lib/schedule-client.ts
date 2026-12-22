/**
 * Browser-safe zero-PII schedule client for the Meadow availability calendar.
 *
 * Strictly zero secrets: never imports `@kropy/astro-kit`, `@ikedadev/sdk`,
 * or build-time env vars. Queries only the public zero-PII endpoint
 * `GET {publicApiUrl}/events/v1/public/calendars/{calendarId}/schedule`
 * (or generates deterministic demo availability when running in demo mode).
 */

export interface PublicSlotBlock {
  starts_at: string;
  ends_at: string;
}

export interface PublicSchedulePayload {
  timezone: string;
  working_hours: Record<string, Array<{ start: string; end: string }>> | null;
  busy_blocks: PublicSlotBlock[];
  available_slots: PublicSlotBlock[];
}

export interface DaySlotItem {
  id: string;
  dateKey: string;
  startsAt: string;
  endsAt: string;
  startLabel: string;
  endLabel: string;
  status: 'available' | 'busy';
}

export interface CalendarDayView {
  dateKey: string;
  weekdayShort: string;
  weekdayLong: string;
  dayNumber: number;
  monthShort: string;
  fullLabel: string;
  isToday: boolean;
  isClosed: boolean;
  slots: DaySlotItem[];
  availableCount: number;
}

const WEEKDAY_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAY_LONG_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const MONTH_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function getStartOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function formatTimeInTimezone(iso: string, timezone: string): { dateKey: string; timeLabel: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { dateKey: iso.slice(0, 10), timeLabel: iso.slice(11, 16) };
  }

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(parsed);

    const lookup: Record<string, string> = {};
    for (const part of parts) {
      lookup[part.type] = part.value;
    }
    const hour = lookup.hour === '24' ? '00' : (lookup.hour ?? '00');
    return {
      dateKey: `${lookup.year}-${lookup.month}-${lookup.day}`,
      timeLabel: `${hour}:${lookup.minute ?? '00'}`,
    };
  } catch {
    return {
      dateKey: formatDateKey(parsed),
      timeLabel: `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`,
    };
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function minutesToLabel(total: number): string {
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/**
 * Deterministic local demo schedule so preview environments without `PUBLIC_API_URL`
 * render a realistic, interactive 7-day veterinary availability calendar.
 */
export function buildDemoWeekSchedule(
  weekStart: Date,
  slotDurationMinutes: number,
  timezone: string,
): PublicSchedulePayload {
  const step = Math.min(120, Math.max(15, slotDurationMinutes || 30));
  const available_slots: PublicSlotBlock[] = [];
  const busy_blocks: PublicSlotBlock[] = [];
  const todayKey = formatDateKey(new Date());

  for (let offset = 0; offset < 7; offset += 1) {
    const dayDate = addDays(weekStart, offset);
    const weekday = dayDate.getDay(); // 0=Sun .. 6=Sat
    if (weekday === 0) continue; // Closed Sundays

    const dateKey = formatDateKey(dayDate);
    if (dateKey < todayKey) continue;

    const windows =
      weekday === 6
        ? [{ start: 9 * 60 + 30, end: 13 * 60 + 30 }]
        : [
            { start: 9 * 60, end: 13 * 60 },
            { start: 14 * 60 + 30, end: 18 * 60 },
          ];

    let slotIndex = 0;
    for (const win of windows) {
      for (let cursor = win.start; cursor + step <= win.end; cursor += step) {
        const startStr = `${dateKey}T${minutesToLabel(cursor)}:00`;
        const endStr = `${dateKey}T${minutesToLabel(cursor + step)}:00`;
        const isBusy = (slotIndex + weekday) % 4 === 1 || (weekday === 2 && slotIndex === 3);

        if (isBusy) {
          busy_blocks.push({ starts_at: startStr, ends_at: endStr });
        } else {
          available_slots.push({ starts_at: startStr, ends_at: endStr });
        }
        slotIndex += 1;
      }
    }
  }

  return {
    timezone,
    working_hours: null,
    busy_blocks,
    available_slots,
  };
}

export async function fetchPublicSchedule(params: {
  publicApiUrl: string | null;
  calendarId: string | null;
  from: string;
  to: string;
  slotDurationMinutes: number;
  timezone: string;
  weekStart: Date;
  signal?: AbortSignal;
}): Promise<{ payload: PublicSchedulePayload; source: 'live' | 'demo' }> {
  if (!params.publicApiUrl || !params.calendarId) {
    return {
      payload: buildDemoWeekSchedule(params.weekStart, params.slotDurationMinutes, params.timezone),
      source: 'demo',
    };
  }

  const cleanBase = params.publicApiUrl.replace(/\/+$/, '');
  const endpoint = new URL(
    `${cleanBase}/events/v1/public/calendars/${encodeURIComponent(params.calendarId)}/schedule`,
  );
  endpoint.searchParams.set('from', params.from);
  endpoint.searchParams.set('to', params.to);
  endpoint.searchParams.set('slot_duration_minutes', String(params.slotDurationMinutes));

  const res = await fetch(endpoint.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: params.signal,
  });

  if (!res.ok) {
    throw new Error(`No se pudo cargar la agenda (${res.status}).`);
  }

  const json = (await res.json()) as {
    success?: boolean;
    data?: PublicSchedulePayload;
  } & Partial<PublicSchedulePayload>;

  const data = json.data ?? json;
  return {
    source: 'live',
    payload: {
      timezone: typeof data.timezone === 'string' && data.timezone ? data.timezone : params.timezone,
      working_hours: (data.working_hours as PublicSchedulePayload['working_hours']) ?? null,
      busy_blocks: Array.isArray(data.busy_blocks) ? data.busy_blocks : [],
      available_slots: Array.isArray(data.available_slots) ? data.available_slots : [],
    },
  };
}

export function buildCalendarWeekDays(
  weekStart: Date,
  payload: PublicSchedulePayload,
  isDemo: boolean,
): CalendarDayView[] {
  const todayKey = formatDateKey(new Date());
  const byDay = new Map<string, DaySlotItem[]>();

  const pushBlock = (block: PublicSlotBlock, status: 'available' | 'busy') => {
    const startInfo = isDemo
      ? { dateKey: block.starts_at.slice(0, 10), timeLabel: block.starts_at.slice(11, 16) }
      : formatTimeInTimezone(block.starts_at, payload.timezone);
    const endInfo = isDemo
      ? { dateKey: block.ends_at.slice(0, 10), timeLabel: block.ends_at.slice(11, 16) }
      : formatTimeInTimezone(block.ends_at, payload.timezone);

    const list = byDay.get(startInfo.dateKey) ?? [];
    list.push({
      id: `${startInfo.dateKey}_${startInfo.timeLabel}_${status}`,
      dateKey: startInfo.dateKey,
      startsAt: block.starts_at,
      endsAt: block.ends_at,
      startLabel: startInfo.timeLabel,
      endLabel: endInfo.timeLabel,
      status,
    });
    byDay.set(startInfo.dateKey, list);
  };

  for (const slot of payload.available_slots) pushBlock(slot, 'available');
  for (const busy of payload.busy_blocks) pushBlock(busy, 'busy');

  const days: CalendarDayView[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const current = addDays(weekStart, offset);
    const dateKey = formatDateKey(current);
    const weekday = current.getDay();
    const daySlots = (byDay.get(dateKey) ?? []).sort((a, b) =>
      a.startLabel.localeCompare(b.startLabel),
    );
    const availableCount = daySlots.filter((s) => s.status === 'available').length;

    days.push({
      dateKey,
      weekdayShort: WEEKDAY_SHORT_ES[weekday] ?? 'Día',
      weekdayLong: WEEKDAY_LONG_ES[weekday] ?? 'Día',
      dayNumber: current.getDate(),
      monthShort: MONTH_SHORT_ES[current.getMonth()] ?? '',
      fullLabel: `${WEEKDAY_LONG_ES[weekday]} ${current.getDate()} de ${MONTH_SHORT_ES[current.getMonth()]}`,
      isToday: dateKey === todayKey,
      isClosed: daySlots.length === 0,
      slots: daySlots,
      availableCount,
    });
  }

  return days;
}
