import type {
  AvailableSlot,
  BusyBlockInput,
  DaySchedule,
  MinuteRange,
  PublicScheduleData,
  TimeRange,
  VisualSegment,
  WeekScheduleModel,
  WorkingHoursMap,
} from "../types.ts";
import {
  DEFAULT_TIMEZONE,
  extractZonedTimeFromIso,
  formatSpanishDateParts,
  formatWeekRangeLabel,
  getWeekDateKeys,
  getZonedDateParts,
  pad2,
  resolveTimezone,
} from "./timezone.ts";

export const DEFAULT_SLOT_INTERVAL_MINUTES = 30;
const FALLBACK_START_MIN = 9 * 60; // 09:00 (solo cuando toda la semana está cerrada)
const FALLBACK_END_MIN = 18 * 60; // 18:00
const BUSY_MERGE_GAP_MINUTES = 1;

const WEEKDAY_ALIASES: Record<number, string[]> = {
  0: ["0", "sun", "sunday", "dom", "domingo"],
  1: ["1", "mon", "monday", "lun", "lunes"],
  2: ["2", "tue", "tuesday", "mar", "martes"],
  3: ["3", "wed", "wednesday", "mie", "miercoles", "miércoles"],
  4: ["4", "thu", "thursday", "jue", "jueves"],
  5: ["5", "fri", "friday", "vie", "viernes"],
  6: ["6", "sat", "saturday", "sab", "sabado", "sábado"],
};

export function parseTimeToMinutes(value: string): number | null {
  const trimmed = value.trim();
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours === 24 && minutes === 0) return 24 * 60;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return hours * 60 + minutes;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Fusiona rangos solapados o contiguos cuya separación sea <= `maxGapMinutes`.
 */
export function mergeRanges(
  ranges: readonly MinuteRange[],
  maxGapMinutes = 0
): MinuteRange[] {
  const valid = ranges
    .filter((r) => r.endMin > r.startMin)
    .map((r) => ({ startMin: r.startMin, endMin: r.endMin }))
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (valid.length === 0) return [];

  const merged: MinuteRange[] = [valid[0]];

  for (let i = 1; i < valid.length; i += 1) {
    const current = valid[i];
    const last = merged[merged.length - 1];
    if (current.startMin - last.endMin <= maxGapMinutes) {
      if (current.endMin > last.endMin) {
        last.endMin = current.endMin;
      }
    } else {
      merged.push(current);
    }
  }

  return merged;
}

/**
 * Resta `subtractors` de `base` y devuelve los sub-rangos resultantes ordenados.
 */
export function subtractRanges(
  base: readonly MinuteRange[],
  subtractors: readonly MinuteRange[]
): MinuteRange[] {
  if (base.length === 0) return [];
  if (subtractors.length === 0) return base.map((r) => ({ ...r }));

  const sortedSub = mergeRanges(subtractors, 0);
  const result: MinuteRange[] = [];

  for (const span of base) {
    let cursor = span.startMin;

    for (const sub of sortedSub) {
      if (sub.endMin <= cursor) continue;
      if (sub.startMin >= span.endMin) break;

      if (sub.startMin > cursor) {
        result.push({ startMin: cursor, endMin: sub.startMin });
      }
      cursor = Math.max(cursor, sub.endMin);
      if (cursor >= span.endMin) break;
    }

    if (cursor < span.endMin) {
      result.push({ startMin: cursor, endMin: span.endMin });
    }
  }

  return result;
}

function getWorkingRangesForWeekday(
  workingHours: WorkingHoursMap | undefined,
  weekday: number
): MinuteRange[] {
  if (!workingHours) return [];

  const aliases = WEEKDAY_ALIASES[weekday] ?? [String(weekday)];
  let rawRanges: TimeRange[] | undefined;

  for (const alias of aliases) {
    if (Array.isArray(workingHours[alias])) {
      rawRanges = workingHours[alias];
      break;
    }
    const lowerKey = Object.keys(workingHours).find(
      (k) => k.toLowerCase() === alias
    );
    if (lowerKey && Array.isArray(workingHours[lowerKey])) {
      rawRanges = workingHours[lowerKey];
      break;
    }
  }

  if (!rawRanges || rawRanges.length === 0) return [];

  const parsed: MinuteRange[] = [];
  for (const item of rawRanges) {
    if (!item || typeof item.start !== "string" || typeof item.end !== "string")
      continue;
    const startMin = parseTimeToMinutes(item.start);
    const endMin = parseTimeToMinutes(item.end);
    if (startMin !== null && endMin !== null && endMin > startMin) {
      parsed.push({ startMin, endMin });
    }
  }

  return mergeRanges(parsed, 0);
}

function groupBusyBlocksByDate(
  busyBlocks: readonly BusyBlockInput[] | undefined,
  timezone: string
): Map<string, MinuteRange[]> {
  const byDate = new Map<string, MinuteRange[]>();
  if (!busyBlocks || busyBlocks.length === 0) return byDate;

  const pushRange = (dateKey: string, startMin: number, endMin: number) => {
    if (endMin <= startMin) return;
    const list = byDate.get(dateKey) ?? [];
    list.push({ startMin, endMin });
    byDate.set(dateKey, list);
  };

  for (const block of busyBlocks) {
    if (!block || typeof block.start !== "string" || typeof block.end !== "string")
      continue;

    const startHHMM = parseTimeToMinutes(block.start);
    const endHHMM = parseTimeToMinutes(block.end);

    if (block.date && startHHMM !== null && endHHMM !== null) {
      pushRange(block.date.trim(), startHHMM, endHHMM);
      continue;
    }

    const isoStart = extractZonedTimeFromIso(block.start, timezone);
    const isoEnd = extractZonedTimeFromIso(block.end, timezone);
    if (!isoStart || !isoEnd) continue;

    if (isoStart.dateKey === isoEnd.dateKey) {
      pushRange(isoStart.dateKey, isoStart.minutes, isoEnd.minutes);
    } else {
      pushRange(isoStart.dateKey, isoStart.minutes, 24 * 60);
      if (isoEnd.minutes > 0) {
        pushRange(isoEnd.dateKey, 0, isoEnd.minutes);
      }
    }
  }

  for (const [dateKey, ranges] of byDate.entries()) {
    byDate.set(dateKey, mergeRanges(ranges, BUSY_MERGE_GAP_MINUTES));
  }

  return byDate;
}

/**
 * Calcula dinámicamente la hora de inicio y cierre visible de la semana
 * a partir de los tramos laborales y expande si un bloque ocupado excede el rango.
 */
export function computeVisibleHourRange(
  workingRangesPerDay: readonly MinuteRange[][],
  busyRangesPerDay: readonly MinuteRange[][]
): { rangeStartMin: number; rangeEndMin: number } {
  let minStart = Number.POSITIVE_INFINITY;
  let maxEnd = Number.NEGATIVE_INFINITY;

  const inspect = (groups: readonly MinuteRange[][]) => {
    for (const dayRanges of groups) {
      for (const r of dayRanges) {
        if (r.startMin < minStart) minStart = r.startMin;
        if (r.endMin > maxEnd) maxEnd = r.endMin;
      }
    }
  };

  inspect(workingRangesPerDay);
  inspect(busyRangesPerDay);

  if (!Number.isFinite(minStart) || !Number.isFinite(maxEnd) || maxEnd <= minStart) {
    return {
      rangeStartMin: FALLBACK_START_MIN,
      rangeEndMin: FALLBACK_END_MIN,
    };
  }

  const rangeStartMin = Math.max(0, Math.floor(minStart / 60) * 60);
  const rangeEndMin = Math.min(24 * 60, Math.ceil(maxEnd / 60) * 60);

  return {
    rangeStartMin,
    rangeEndMin:
      rangeEndMin > rangeStartMin ? rangeEndMin : Math.min(24 * 60, rangeStartMin + 60),
  };
}

function makeSegment(
  dateKey: string,
  kind: VisualSegment["kind"],
  startMin: number,
  endMin: number,
  isPast: boolean
): VisualSegment {
  const startLabel = formatMinutesToHHMM(startMin);
  const endLabel = formatMinutesToHHMM(endMin);
  return {
    id: `${dateKey}-${kind}-${startMin}-${endMin}`,
    kind,
    startMin,
    endMin,
    startLabel,
    endLabel,
    isPast,
  };
}

function buildDaySchedule(params: {
  dateKey: string;
  workingRanges: MinuteRange[];
  busyRanges: MinuteRange[];
  rangeStartMin: number;
  rangeEndMin: number;
  slotIntervalMinutes: number;
  nowDateKey: string;
  nowMinutes: number;
}): DaySchedule {
  const {
    dateKey,
    workingRanges,
    busyRanges,
    rangeStartMin,
    rangeEndMin,
    slotIntervalMinutes,
    nowDateKey,
    nowMinutes,
  } = params;

  const dateInfo = formatSpanishDateParts(dateKey);
  const isToday = dateKey === nowDateKey;
  const isPastDay = dateKey < nowDateKey;

  const clippedWorking = workingRanges
    .map((r) => ({
      startMin: Math.max(rangeStartMin, r.startMin),
      endMin: Math.min(rangeEndMin, r.endMin),
    }))
    .filter((r) => r.endMin > r.startMin);

  const clippedBusy = busyRanges
    .map((r) => ({
      startMin: Math.max(rangeStartMin, r.startMin),
      endMin: Math.min(rangeEndMin, r.endMin),
    }))
    .filter((r) => r.endMin > r.startMin);

  const isClosedDay = clippedWorking.length === 0 && clippedBusy.length === 0;

  if (isClosedDay) {
    return {
      dateKey,
      weekday: dateInfo.weekday,
      dayNumber: dateInfo.dayNumber,
      shortName: dateInfo.shortName,
      longName: dateInfo.longName,
      fullDateLabel: dateInfo.fullDateLabel,
      isToday,
      isPastDay,
      isClosedDay: true,
      hasAvailableSlots: false,
      availableCount: 0,
      segments: [
        makeSegment(dateKey, "closed", rangeStartMin, rangeEndMin, isPastDay),
      ],
      availableSlots: [],
    };
  }

  const segments: VisualSegment[] = [];
  const availableSlots: AvailableSlot[] = [];

  // 1. Bloques ocupados / reservados (siempre prevalecen visualmente como "Reservado")
  for (const busy of clippedBusy) {
    const busyIsPast = isPastDay || (isToday && busy.endMin <= nowMinutes);
    segments.push(
      makeSegment(dateKey, "busy", busy.startMin, busy.endMin, busyIsPast)
    );
  }

  // 2. Zonas fuera de horario laboral y pausas (colación) entre tramos laborales
  const nonWorking = subtractRanges(
    [{ startMin: rangeStartMin, endMin: rangeEndMin }],
    clippedWorking
  );
  const nonWorkingVisible = subtractRanges(nonWorking, clippedBusy);

  const firstWorkStart =
    clippedWorking.length > 0 ? clippedWorking[0].startMin : rangeEndMin;
  const lastWorkEnd =
    clippedWorking.length > 0
      ? clippedWorking[clippedWorking.length - 1].endMin
      : rangeStartMin;

  for (const gap of nonWorkingVisible) {
    const isBreakBetweenSpans =
      clippedWorking.length > 1 &&
      gap.startMin >= firstWorkStart &&
      gap.endMin <= lastWorkEnd;
    const gapIsPast = isPastDay || (isToday && gap.endMin <= nowMinutes);
    segments.push(
      makeSegment(
        dateKey,
        isBreakBetweenSpans ? "break" : "closed",
        gap.startMin,
        gap.endMin,
        gapIsPast
      )
    );
  }

  // 3. Zonas libres dentro de horario laboral (restando ocupados)
  const freeRanges = subtractRanges(clippedWorking, clippedBusy);

  for (const free of freeRanges) {
    if (isPastDay) {
      segments.push(
        makeSegment(dateKey, "past", free.startMin, free.endMin, true)
      );
      continue;
    }

    let openStart = free.startMin;

    if (isToday && nowMinutes > free.startMin) {
      const pastEnd = Math.min(free.endMin, nowMinutes);
      if (pastEnd > free.startMin) {
        segments.push(
          makeSegment(dateKey, "past", free.startMin, pastEnd, true)
        );
      }
      openStart = pastEnd;
    }

    if (openStart >= free.endMin) continue;

    // Alinear el primer slot futuro al siguiente múltiplo de `slotIntervalMinutes` si `nowMinutes` cayó a mitad de un slot
    let slotCursor = openStart;
    if (isToday && openStart === nowMinutes && openStart > free.startMin) {
      const remainder = (openStart - free.startMin) % slotIntervalMinutes;
      if (remainder !== 0) {
        const aligned = Math.min(
          free.endMin,
          openStart + (slotIntervalMinutes - remainder)
        );
        if (aligned > openStart) {
          segments.push(
            makeSegment(dateKey, "past", openStart, aligned, true)
          );
        }
        slotCursor = aligned;
      }
    }

    // Dividir el tramo futuro disponible en slots clickeables de `slotIntervalMinutes`
    while (slotCursor + slotIntervalMinutes <= free.endMin) {
      const slotEnd = slotCursor + slotIntervalMinutes;
      const startLabel = formatMinutesToHHMM(slotCursor);
      const endLabel = formatMinutesToHHMM(slotEnd);

      segments.push(
        makeSegment(dateKey, "available", slotCursor, slotEnd, false)
      );
      availableSlots.push({
        id: `${dateKey}-slot-${slotCursor}`,
        dateKey,
        startMin: slotCursor,
        endMin: slotEnd,
        startLabel,
        endLabel,
      });

      slotCursor = slotEnd;
    }

    // Si queda un residuo menor al intervalo mínimo, se muestra como no reservable
    if (slotCursor < free.endMin) {
      segments.push(
        makeSegment(dateKey, "closed", slotCursor, free.endMin, false)
      );
    }
  }

  segments.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  return {
    dateKey,
    weekday: dateInfo.weekday,
    dayNumber: dateInfo.dayNumber,
    shortName: dateInfo.shortName,
    longName: dateInfo.longName,
    fullDateLabel: dateInfo.fullDateLabel,
    isToday,
    isPastDay,
    isClosedDay: false,
    hasAvailableSlots: availableSlots.length > 0,
    availableCount: availableSlots.length,
    segments,
    availableSlots,
  };
}

/**
 * Motor principal puro: construye el modelo completo de una semana (Lun–Dom)
 * con eje vertical automático, pausas multi-tramo, fusión de ocupados y horas pasadas en `timezone`.
 */
export function buildWeekSchedule(params: {
  weekStartKey: string;
  schedule: PublicScheduleData;
  now?: Date;
}): WeekScheduleModel {
  const { weekStartKey, schedule, now = new Date() } = params;
  const timezone = resolveTimezone(schedule.timezone || DEFAULT_TIMEZONE);
  const slotIntervalMinutes =
    typeof schedule.slotIntervalMinutes === "number" &&
    schedule.slotIntervalMinutes >= 15 &&
    schedule.slotIntervalMinutes <= 120
      ? Math.round(schedule.slotIntervalMinutes)
      : DEFAULT_SLOT_INTERVAL_MINUTES;

  const nowParts = getZonedDateParts(now, timezone);
  const weekDateKeys = getWeekDateKeys(weekStartKey);
  const weekEndKey = weekDateKeys[weekDateKeys.length - 1];

  const busyByDate = groupBusyBlocksByDate(schedule.busyBlocks, timezone);

  const workingRangesPerDay = weekDateKeys.map((dateKey) => {
    const { weekday } = formatSpanishDateParts(dateKey);
    return getWorkingRangesForWeekday(schedule.workingHours, weekday);
  });

  const busyRangesPerDay = weekDateKeys.map(
    (dateKey) => busyByDate.get(dateKey) ?? []
  );

  const { rangeStartMin, rangeEndMin } = computeVisibleHourRange(
    workingRangesPerDay,
    busyRangesPerDay
  );

  const hourMarks: number[] = [];
  for (let m = rangeStartMin; m <= rangeEndMin; m += 60) {
    hourMarks.push(Math.floor(m / 60));
  }

  const days = weekDateKeys.map((dateKey, index) =>
    buildDaySchedule({
      dateKey,
      workingRanges: workingRangesPerDay[index],
      busyRanges: busyRangesPerDay[index],
      rangeStartMin,
      rangeEndMin,
      slotIntervalMinutes,
      nowDateKey: nowParts.dateKey,
      nowMinutes: nowParts.totalMinutes,
    })
  );

  const hasAnyAvailableSlot = days.some((d) => d.hasAvailableSlots);
  const allDaysClosed = days.every((d) => d.isClosedDay);

  return {
    timezone,
    slotIntervalMinutes,
    weekStartKey,
    weekEndKey,
    rangeLabel: formatWeekRangeLabel(weekStartKey, weekEndKey),
    rangeStartMin,
    rangeEndMin,
    hourMarks,
    nowDateKey: nowParts.dateKey,
    nowMinutes: nowParts.totalMinutes,
    days,
    hasAnyAvailableSlot,
    allDaysClosed,
  };
}
