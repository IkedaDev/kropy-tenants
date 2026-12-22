import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildWeekSchedule,
  computeVisibleHourRange,
  DEFAULT_SLOT_INTERVAL_MINUTES,
  mergeRanges,
} from "./scheduleEngine.ts";
import { buildZonedSlotTimestamp } from "./timezone.ts";
import type { PublicScheduleData } from "../types.ts";

describe("scheduleEngine", () => {
  it("calcula dinámicamente el rango horario vertical y expande si un bloque ocupado lo excede", () => {
    const schedule: PublicScheduleData = {
      timezone: "America/Santiago",
      workingHours: {
        "1": [{ start: "10:30", end: "18:30" }],
        "2": [{ start: "09:15", end: "19:00" }],
      },
      busyBlocks: [
        // Bloque ocupado fuera de horario (20:30) debe expandir el eje vertical a 21:00
        { date: "2026-12-08", start: "19:30", end: "20:30" },
      ],
    };

    const model = buildWeekSchedule({
      weekStartKey: "2026-12-07", // Lunes
      schedule,
      now: new Date("2026-12-07T08:00:00-03:00"),
    });

    assert.equal(model.slotIntervalMinutes, DEFAULT_SLOT_INTERVAL_MINUTES);
    assert.equal(model.rangeStartMin, 9 * 60); // floor(09:15) -> 09:00
    assert.equal(model.rangeEndMin, 21 * 60); // ceil(20:30) -> 21:00
    assert.deepEqual(model.hourMarks, [
      9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ]);
  });

  it("clasifica correctamente días cerrados y pausas de colación multi-tramo", () => {
    const schedule: PublicScheduleData = {
      timezone: "America/Santiago",
      workingHours: {
        "0": [], // Domingo cerrado
        "1": [
          { start: "09:00", end: "13:00" },
          { start: "14:30", end: "18:00" },
        ],
      },
      busyBlocks: [],
    };

    const model = buildWeekSchedule({
      weekStartKey: "2026-12-07",
      schedule,
      now: new Date("2026-12-07T08:00:00-03:00"),
    });

    const monday = model.days[0];
    const sunday = model.days[6];

    assert.equal(sunday.isClosedDay, true);
    assert.equal(sunday.availableSlots.length, 0);
    assert.equal(sunday.segments.length, 1);
    assert.equal(sunday.segments[0].kind, "closed");

    assert.equal(monday.isClosedDay, false);
    const breakSegments = monday.segments.filter((s) => s.kind === "break");
    assert.equal(breakSegments.length, 1);
    assert.equal(breakSegments[0].startLabel, "13:00");
    assert.equal(breakSegments[0].endLabel, "14:30");

    // 4 horas mañana (8 slots de 30m) + 3.5 horas tarde (7 slots de 30m) = 15 slots
    assert.equal(monday.availableSlots.length, 15);
    assert.equal(monday.availableSlots[0].startLabel, "09:00");
    assert.equal(monday.availableSlots[7].startLabel, "12:30");
    assert.equal(monday.availableSlots[8].startLabel, "14:30");
    assert.equal(monday.availableSlots[14].startLabel, "17:30");
  });

  it("fusiona bloques ocupados contiguos con gap <= 1 min y mantiene separados los de gap > 1 min", () => {
    const merged = mergeRanges(
      [
        { startMin: 600, endMin: 660 }, // 10:00 - 11:00
        { startMin: 661, endMin: 720 }, // 11:01 - 12:00 (gap = 1 min -> fusiona)
        { startMin: 722, endMin: 780 }, // 12:02 - 13:00 (gap = 2 min -> separado)
      ],
      1
    );

    assert.deepEqual(merged, [
      { startMin: 600, endMin: 720 },
      { startMin: 722, endMin: 780 },
    ]);

    const schedule: PublicScheduleData = {
      timezone: "America/Santiago",
      workingHours: {
        "1": [{ start: "09:00", end: "15:00" }],
      },
      busyBlocks: [
        { date: "2026-12-07", start: "10:00", end: "11:00" },
        { date: "2026-12-07", start: "11:01", end: "12:00" },
      ],
    };

    const model = buildWeekSchedule({
      weekStartKey: "2026-12-07",
      schedule,
      now: new Date("2026-12-07T08:00:00-03:00"),
    });

    const busySegments = model.days[0].segments.filter((s) => s.kind === "busy");
    assert.equal(busySegments.length, 1);
    assert.equal(busySegments[0].startLabel, "10:00");
    assert.equal(busySegments[0].endLabel, "12:00");
  });

  it("marca horas pasadas estrictamente según la timezone del calendario (America/Santiago)", () => {
    const schedule: PublicScheduleData = {
      timezone: "America/Santiago",
      workingHours: {
        "1": [{ start: "09:00", end: "13:00" }],
        "2": [{ start: "09:00", end: "13:00" }],
      },
      busyBlocks: [],
    };

    // En diciembre Chile es UTC-3: 14:15Z corresponde a 11:15 en America/Santiago del martes 8
    const nowUtc = new Date("2026-12-08T14:15:00Z");

    const model = buildWeekSchedule({
      weekStartKey: "2026-12-07",
      schedule,
      now: nowUtc,
    });

    assert.equal(model.nowDateKey, "2026-12-08");
    assert.equal(model.nowMinutes, 11 * 60 + 15);

    const monday = model.days[0];
    const tuesday = model.days[1];

    // Lunes completo está en el pasado
    assert.equal(monday.isPastDay, true);
    assert.equal(monday.availableSlots.length, 0);
    assert.ok(monday.segments.every((s) => s.kind === "past"));

    // Martes es hoy: antes de 11:30 está pasado (11:15 alinea al siguiente slot de 30m -> 11:30)
    assert.equal(tuesday.isToday, true);
    assert.deepEqual(
      tuesday.availableSlots.map((s) => s.startLabel),
      ["11:30", "12:00", "12:30"]
    );
  });

  it("soporta busyBlocks en formato ISO-8601 convirtiendo a la timezone del calendario", () => {
    const schedule: PublicScheduleData = {
      timezone: "America/Santiago",
      workingHours: {
        "3": [{ start: "10:00", end: "14:00" }], // Miércoles 9
      },
      busyBlocks: [
        // 14:00Z - 15:00Z = 11:00 - 12:00 en America/Santiago (UTC-3)
        {
          start: "2026-12-09T14:00:00Z",
          end: "2026-12-09T15:00:00Z",
        },
      ],
    };

    const model = buildWeekSchedule({
      weekStartKey: "2026-12-07",
      schedule,
      now: new Date("2026-12-07T09:00:00-03:00"),
    });

    const wednesday = model.days[2];
    const busy = wednesday.segments.filter((s) => s.kind === "busy");
    assert.equal(busy.length, 1);
    assert.equal(busy[0].startLabel, "11:00");
    assert.equal(busy[0].endLabel, "12:00");
  });

  it("usa fallback seguro si toda la semana está cerrada sin bloques", () => {
    const range = computeVisibleHourRange([[], []], [[], []]);
    assert.equal(range.rangeStartMin, 9 * 60);
    assert.equal(range.rangeEndMin, 18 * 60);
  });

  it("calcula el offset DST real de America/Santiago en invierno (-04:00) y verano (-03:00)", () => {
    const winter = buildZonedSlotTimestamp("2026-07-15", 9 * 60, "America/Santiago");
    assert.equal(winter.offsetLabel, "-04:00");
    assert.equal(winter.iso, "2026-07-15T09:00:00-04:00");
    assert.equal(winter.date.toISOString(), "2026-07-15T13:00:00.000Z");

    const summer = buildZonedSlotTimestamp("2026-12-22", 9 * 60, "America/Santiago");
    assert.equal(summer.offsetLabel, "-03:00");
    assert.equal(summer.iso, "2026-12-22T09:00:00-03:00");
    assert.equal(summer.date.toISOString(), "2026-12-22T12:00:00.000Z");
  });
});
