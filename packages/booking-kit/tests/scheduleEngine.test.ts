import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SLOT_INTERVAL_MINUTES,
  buildWeekSchedule,
  computeVisibleHourRange,
  mergeRanges,
} from '../src/core/scheduleEngine.js';
import type { PublicScheduleData } from '../src/core/types.js';

describe('scheduleEngine', () => {
  it('calcula dinámicamente el rango horario vertical y expande si un bloque ocupado lo excede', () => {
    const schedule: PublicScheduleData = {
      timezone: 'America/Santiago',
      workingHours: {
        '1': [{ start: '10:30', end: '18:30' }],
        '2': [{ start: '09:15', end: '19:00' }],
      },
      busyBlocks: [{ date: '2026-12-08', start: '19:30', end: '20:30' }],
    };

    const model = buildWeekSchedule({
      weekStartKey: '2026-12-07',
      schedule,
      now: new Date('2026-12-07T08:00:00-03:00'),
    });

    expect(model.slotIntervalMinutes).toBe(DEFAULT_SLOT_INTERVAL_MINUTES);
    expect(model.rangeStartMin).toBe(9 * 60);
    expect(model.rangeEndMin).toBe(21 * 60);
    expect(model.hourMarks).toEqual([
      9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ]);
  });

  it('clasifica correctamente días cerrados y pausas de colación multi-tramo', () => {
    const schedule: PublicScheduleData = {
      timezone: 'America/Santiago',
      workingHours: {
        '0': [],
        '1': [
          { start: '09:00', end: '13:00' },
          { start: '14:30', end: '18:00' },
        ],
      },
      busyBlocks: [],
    };

    const model = buildWeekSchedule({
      weekStartKey: '2026-12-07',
      schedule,
      now: new Date('2026-12-07T08:00:00-03:00'),
    });

    const monday = model.days[0]!;
    const sunday = model.days[6]!;

    expect(sunday.isClosedDay).toBe(true);
    expect(sunday.availableSlots).toHaveLength(0);
    expect(monday.segments.filter((s) => s.kind === 'break')).toHaveLength(1);
    expect(monday.availableSlots).toHaveLength(15);
  });

  it('fusiona bloques ocupados contiguos con gap <= 1 min y separa gap > 1 min', () => {
    const merged = mergeRanges(
      [
        { startMin: 600, endMin: 660 },
        { startMin: 661, endMin: 720 },
        { startMin: 722, endMin: 780 },
      ],
      1,
    );

    expect(merged).toEqual([
      { startMin: 600, endMin: 720 },
      { startMin: 722, endMin: 780 },
    ]);
  });

  it('marca horas pasadas estrictamente según la timezone del calendario', () => {
    const schedule: PublicScheduleData = {
      timezone: 'America/Santiago',
      workingHours: {
        '1': [{ start: '09:00', end: '13:00' }],
        '2': [{ start: '09:00', end: '13:00' }],
      },
      busyBlocks: [],
    };

    const model = buildWeekSchedule({
      weekStartKey: '2026-12-07',
      schedule,
      now: new Date('2026-12-08T14:15:00Z'), // 11:15 CLT
    });

    expect(model.days[0]!.isPastDay).toBe(true);
    expect(model.days[0]!.availableSlots).toHaveLength(0);
    expect(model.days[1]!.availableSlots.map((s) => s.startLabel)).toEqual([
      '11:30',
      '12:00',
      '12:30',
    ]);
  });

  it('usa fallback seguro si toda la semana está cerrada', () => {
    expect(computeVisibleHourRange([[], []], [[], []])).toEqual({
      rangeStartMin: 9 * 60,
      rangeEndMin: 18 * 60,
    });
  });
});
