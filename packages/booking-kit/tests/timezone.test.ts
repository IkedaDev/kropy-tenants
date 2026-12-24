import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  buildZonedSlotTimestamp,
  extractZonedTimeFromIso,
  formatCompactWeekRange,
  getMondayOfWeekKey,
  resolveTimezone,
} from '../src/core/timezone.js';

describe('timezone', () => {
  it('calcula el offset DST real de America/Santiago en invierno (-04:00) y verano (-03:00)', () => {
    const winter = buildZonedSlotTimestamp('2026-07-15', 9 * 60, 'America/Santiago');
    expect(winter.offsetLabel).toBe('-04:00');
    expect(winter.iso).toBe('2026-07-15T09:00:00-04:00');
    expect(winter.date.toISOString()).toBe('2026-07-15T13:00:00.000Z');

    const summer = buildZonedSlotTimestamp('2026-12-22', 9 * 60, 'America/Santiago');
    expect(summer.offsetLabel).toBe('-03:00');
    expect(summer.iso).toBe('2026-12-22T09:00:00-03:00');
    expect(summer.date.toISOString()).toBe('2026-12-22T12:00:00.000Z');
  });

  it('soporta otras zonas IANA con DST real (Europe/Madrid en invierno +01:00 y verano +02:00)', () => {
    const winter = buildZonedSlotTimestamp('2026-01-15', 10 * 60, 'Europe/Madrid');
    expect(winter.offsetLabel).toBe('+01:00');
    expect(winter.iso).toBe('2026-01-15T10:00:00+01:00');

    const summer = buildZonedSlotTimestamp('2026-07-15', 10 * 60, 'Europe/Madrid');
    expect(summer.offsetLabel).toBe('+02:00');
    expect(summer.iso).toBe('2026-07-15T10:00:00+02:00');
  });

  it('resuelve fallback seguro ante timezone inválida o vacía', () => {
    expect(resolveTimezone('')).toBe(DEFAULT_TIMEZONE);
    expect(resolveTimezone('Invalid/Zone_Name')).toBe(DEFAULT_TIMEZONE);
    expect(resolveTimezone('America/Mexico_City')).toBe('America/Mexico_City');
  });

  it('calcula lunes de la semana, desplazamientos y rangos compactos', () => {
    expect(getMondayOfWeekKey('2026-12-13')).toBe('2026-12-07'); // Domingo -> Lunes previo
    expect(addDaysToDateKey('2026-12-28', 6)).toBe('2027-01-03');
    expect(formatCompactWeekRange('2026-12-07', '2026-12-13')).toBe('7 – 13 dic');
    expect(formatCompactWeekRange('2026-12-28', '2027-01-03')).toBe(
      '28 dic – 3 ene 2027',
    );
  });

  it('convierte ISO UTC a fecha y minutos en timezone destino', () => {
    const res = extractZonedTimeFromIso('2026-12-09T14:00:00Z', 'America/Santiago');
    expect(res).toEqual({ dateKey: '2026-12-09', minutes: 11 * 60 });
  });
});
