import type {
  AvailabilityQuery,
  AvailabilitySource,
  PublicScheduleData,
} from '../core/types.js';
import { DEFAULT_TIMEZONE, resolveTimezone } from '../core/timezone.js';

export interface PublicScheduleApiEnvelope {
  success: boolean;
  data?: PublicScheduleData;
  message?: string;
}

export interface HttpAvailabilitySourceOptions {
  /** URL base del backend público (ej. `https://api.midominio.cl/v1`). Nunca leer `import.meta.env` aquí. */
  baseUrl: string;
  /** Ruta del endpoint de disponibilidad. Default: `"/appointments/public-schedule"`. */
  endpointPath?: string;
  /** Zona horaria de respaldo si el backend omite `timezone`. Default: `"America/Santiago"`. */
  defaultTimezone?: string;
  /** Cabeceras adicionales opcionales (nunca incluir secretos privados). */
  headers?: Record<string, string>;
  /** Implementación de `fetch` opcional (útil para tests). */
  fetchImpl?: typeof globalThis.fetch;
}

function buildCacheKey(
  query: Pick<AvailabilityQuery, 'from' | 'to' | 'calendarId' | 'resourceId'>,
): string {
  return [
    query.from,
    query.to,
    query.calendarId ?? '',
    query.resourceId ?? '',
  ].join('|');
}

/**
 * Crea un `AvailabilitySource` HTTP con caché aislada por instancia (sin estado global mutable).
 * Propaga `from`, `to`, `calendarId` y `resourceId` como query params.
 */
export function createHttpAvailabilitySource(
  options: HttpAvailabilitySourceOptions,
): AvailabilitySource {
  const cleanBaseUrl = options.baseUrl.replace(/\/+$/, '');
  const endpointPath = options.endpointPath ?? '/appointments/public-schedule';
  const defaultTz = resolveTimezone(options.defaultTimezone ?? DEFAULT_TIMEZONE);
  const fetchFn =
    options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  const cache = new Map<string, PublicScheduleData>();

  return {
    getCachedWeek(query) {
      return cache.get(buildCacheKey(query));
    },

    clearCache() {
      cache.clear();
    },

    async fetchWeek(query: AvailabilityQuery): Promise<PublicScheduleData> {
      const cacheKey = buildCacheKey(query);
      if (!query.forceRefresh) {
        const cached = cache.get(cacheKey);
        if (cached) return cached;
      }

      const url = new URL(`${cleanBaseUrl}${endpointPath}`);
      url.searchParams.set('from', query.from);
      url.searchParams.set('to', query.to);
      if (query.calendarId) {
        url.searchParams.set('calendarId', query.calendarId);
      }
      if (query.resourceId) {
        url.searchParams.set('resourceId', query.resourceId);
      }

      const response = await fetchFn(url.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...options.headers,
        },
        signal: query.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new Error(`API Error (${response.status}): ${errorBody}`);
      }

      const payload = (await response.json()) as PublicScheduleApiEnvelope;
      if (!payload?.success || !payload.data) {
        throw new Error(
          payload?.message || 'No se pudo obtener la disponibilidad de la agenda.',
        );
      }

      const normalized: PublicScheduleData = {
        timezone: resolveTimezone(payload.data.timezone || defaultTz),
        slotIntervalMinutes: payload.data.slotIntervalMinutes,
        workingHours: payload.data.workingHours ?? {},
        busyBlocks: Array.isArray(payload.data.busyBlocks)
          ? payload.data.busyBlocks
          : [],
      };

      cache.set(cacheKey, normalized);
      return normalized;
    },
  };
}
