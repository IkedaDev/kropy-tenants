export const DEFAULT_TIMEZONE = 'America/Santiago';

const SPANISH_SHORT_DAYS = [
  'Dom',
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
] as const;

const SPANISH_LONG_DAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
] as const;

const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

const SPANISH_SHORT_MONTHS = [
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
] as const;

export interface ZonedNowParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateKey: string;
  totalMinutes: number;
  weekday: number;
}

export function resolveTimezone(timezone?: string): string {
  const candidate = timezone?.trim();
  if (!candidate) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDateKey(
  year: number,
  month: number,
  day: number,
): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseDateKey(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const parts = dateKey.split('-').map(Number);
  return {
    year: parts[0] ?? 1970,
    month: parts[1] ?? 1,
    day: parts[2] ?? 1,
  };
}

export function getWeekdayFromDateKey(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getZonedDateParts(
  date: Date,
  timezone: string,
): ZonedNowParts {
  const safeTz = resolveTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((p) => p.type === type)?.value ?? '0';
    return Number(raw);
  };

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const rawHour = get('hour');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = get('minute');
  const dateKey = formatDateKey(year, month, day);

  return {
    year,
    month,
    day,
    hour,
    minute,
    dateKey,
    totalMinutes: hour * 60 + minute,
    weekday: getWeekdayFromDateKey(dateKey),
  };
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateKey(
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate(),
  );
}

/**
 * Devuelve la fecha YYYY-MM-DD del Lunes de la semana (Lun–Dom) que contiene `dateKey`.
 */
export function getMondayOfWeekKey(dateKey: string): string {
  const weekday = getWeekdayFromDateKey(dateKey); // 0=Dom, 1=Lun, ..., 6=Sáb
  const offsetToMonday = weekday === 0 ? -6 : 1 - weekday;
  return addDaysToDateKey(dateKey, offsetToMonday);
}

export function getWeekDateKeys(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(mondayKey, i));
}

export function formatSpanishDateParts(dateKey: string): {
  weekday: number;
  dayNumber: number;
  shortName: string;
  longName: string;
  monthName: string;
  shortMonthName: string;
  fullDateLabel: string;
} {
  const { month, day } = parseDateKey(dateKey);
  const weekday = getWeekdayFromDateKey(dateKey);
  const shortName = SPANISH_SHORT_DAYS[weekday] ?? '';
  const longName = SPANISH_LONG_DAYS[weekday] ?? '';
  const monthName = SPANISH_MONTHS[month - 1] ?? '';
  const shortMonthName = SPANISH_SHORT_MONTHS[month - 1] ?? '';

  return {
    weekday,
    dayNumber: day,
    shortName,
    longName,
    monthName,
    shortMonthName,
    fullDateLabel: `${longName} ${day} de ${monthName}`,
  };
}

export function formatWeekRangeLabel(
  weekStartKey: string,
  weekEndKey: string,
): string {
  const start = parseDateKey(weekStartKey);
  const end = parseDateKey(weekEndKey);
  const startMonth = SPANISH_MONTHS[start.month - 1] ?? '';
  const endMonth = SPANISH_MONTHS[end.month - 1] ?? '';

  if (start.year === end.year && start.month === end.month) {
    return `${start.day} – ${end.day} de ${endMonth}`;
  }

  if (start.year === end.year) {
    return `${start.day} de ${SPANISH_SHORT_MONTHS[start.month - 1]} – ${end.day} de ${SPANISH_SHORT_MONTHS[end.month - 1]}`;
  }

  return `${start.day} de ${startMonth} ${start.year} – ${end.day} de ${endMonth} ${end.year}`;
}

export function formatCompactWeekRange(
  startKey: string,
  endKey: string,
): string {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  const sMonth = SPANISH_SHORT_MONTHS[s.month - 1] ?? '';
  const eMonth = SPANISH_SHORT_MONTHS[e.month - 1] ?? '';

  if (s.year === e.year && s.month === e.month) {
    return `${s.day} – ${e.day} ${eMonth}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${sMonth} – ${e.day} ${eMonth}`;
  }
  return `${s.day} ${sMonth} – ${e.day} ${eMonth} ${e.year}`;
}

/**
 * Extrae `dateKey` y minutos del día en `timezone` a partir de un timestamp ISO-8601.
 */
export function extractZonedTimeFromIso(
  isoString: string,
  timezone: string,
): { dateKey: string; minutes: number } | null {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = getZonedDateParts(parsed, timezone);
  return {
    dateKey: parts.dateKey,
    minutes: parts.totalMinutes,
  };
}

function getTimezoneOffsetMsAt(utcMs: number, timezone: string): number {
  const safeTz = resolveTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((p) => p.type === type)?.value ?? '0';
    return Number(raw);
  };

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const rawHour = get('hour');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = get('minute');
  const second = get('second');

  const zonedAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  return zonedAsUtcMs - utcMs;
}

/**
 * Construye el instante UTC exacto (`Date`) y el timestamp ISO-8601 con offset real
 * (respetando DST de invierno/verano vía `Intl.DateTimeFormat`, sin hardcodear offsets)
 * para una fecha local `YYYY-MM-DD` y minuto del día en `timezone`.
 */
export function buildZonedSlotTimestamp(
  dateKey: string,
  totalMinutes: number,
  timezone: string = DEFAULT_TIMEZONE,
): { date: Date; iso: string; offsetLabel: string } {
  const safeTz = resolveTimezone(timezone);
  const { year, month, day } = parseDateKey(dateKey);
  const clampedMin = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hour = Math.floor(clampedMin / 60);
  const minute = clampedMin % 60;

  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstOffsetMs = getTimezoneOffsetMsAt(guessUtcMs, safeTz);
  const refinedUtcMs = guessUtcMs - firstOffsetMs;
  const finalOffsetMs = getTimezoneOffsetMsAt(refinedUtcMs, safeTz);
  const exactUtcMs = guessUtcMs - finalOffsetMs;

  const offsetTotalMin = Math.round(finalOffsetMs / 60_000);
  const sign = offsetTotalMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetTotalMin);
  const offsetHours = Math.floor(absMin / 60);
  const offsetMins = absMin % 60;
  const offsetLabel = `${sign}${pad2(offsetHours)}:${pad2(offsetMins)}`;

  return {
    date: new Date(exactUtcMs),
    iso: `${dateKey}T${pad2(hour)}:${pad2(minute)}:00${offsetLabel}`,
    offsetLabel,
  };
}
