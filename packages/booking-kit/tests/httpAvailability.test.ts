import { describe, expect, it, vi } from 'vitest';
import {
  AvailabilityFetchError,
  createHttpAvailabilitySource,
} from '../src/adapters/httpAvailability.js';

describe('createHttpAvailabilitySource', () => {
  it('propaga from, to, calendarId y resourceId y aísla caché por instancia y alcance', async () => {
    const calls: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            timezone: 'America/Santiago',
            workingHours: { '1': [{ start: '09:00', end: '12:00' }] },
            busyBlocks: [],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof globalThis.fetch;

    const source = createHttpAvailabilitySource({
      baseUrl: 'https://api.example.com/v1/',
      fetchImpl: mockFetch,
    });

    await source.fetchWeek({
      from: '2026-12-07',
      to: '2026-12-13',
      calendarId: 'cal-a',
      resourceId: 'pro-1',
    });
    // Segunda llamada idéntica usa caché
    await source.fetchWeek({
      from: '2026-12-07',
      to: '2026-12-13',
      calendarId: 'cal-a',
      resourceId: 'pro-1',
    });
    // Cambio de calendarId hace fetch nuevo
    await source.fetchWeek({
      from: '2026-12-07',
      to: '2026-12-13',
      calendarId: 'cal-b',
      resourceId: 'pro-1',
    });

    expect(calls).toHaveLength(2);
    expect(calls[0]).toBe(
      'https://api.example.com/v1/appointments/public-schedule?from=2026-12-07&to=2026-12-13&calendarId=cal-a&resourceId=pro-1',
    );
    expect(calls[1]).toBe(
      'https://api.example.com/v1/appointments/public-schedule?from=2026-12-07&to=2026-12-13&calendarId=cal-b&resourceId=pro-1',
    );
  });

  it('rechaza limpiamente con AvailabilityFetchError(unconfigured) sin invocar fetch si baseUrl está vacío', async () => {
    const mockFetch = vi.fn() as unknown as typeof globalThis.fetch;
    const source = createHttpAvailabilitySource({
      baseUrl: '',
      fetchImpl: mockFetch,
    });

    await expect(
      source.fetchWeek({ from: '2026-12-07', to: '2026-12-13' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AvailabilityFetchError && err.kind === 'unconfigured',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('convierte fallos de red (ERR_CONNECTION_REFUSED / TypeError) en AvailabilityFetchError(network) sin console.error', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mockFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof globalThis.fetch;

    const source = createHttpAvailabilitySource({
      baseUrl: 'https://api.example.com/v1',
      fetchImpl: mockFetch,
    });

    await expect(
      source.fetchWeek({ from: '2026-12-07', to: '2026-12-13' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AvailabilityFetchError && err.kind === 'network',
    );
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
