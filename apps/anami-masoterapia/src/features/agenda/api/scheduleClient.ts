import { apiClient } from "../../../core/api/client";
import type {
  PublicScheduleApiResponse,
  PublicScheduleData,
} from "../types";
import { DEFAULT_TIMEZONE } from "../utils/timezone";

const weekScheduleCache = new Map<string, PublicScheduleData>();

export interface FetchScheduleOptions {
  signal?: AbortSignal;
  forceRefresh?: boolean;
}

export function getCachedWeekSchedule(
  from: string,
  to: string
): PublicScheduleData | undefined {
  return weekScheduleCache.get(`${from}_${to}`);
}

export function clearWeekScheduleCache(): void {
  weekScheduleCache.clear();
}

export async function fetchPublicWeekSchedule(
  from: string,
  to: string,
  options: FetchScheduleOptions = {}
): Promise<PublicScheduleData> {
  const cacheKey = `${from}_${to}`;

  if (!options.forceRefresh) {
    const cached = weekScheduleCache.get(cacheKey);
    if (cached) return cached;
  }

  const response = await apiClient.get<PublicScheduleApiResponse>(
    "/appointments/public-schedule",
    {
      params: { from, to },
      signal: options.signal,
    }
  );

  if (!response?.success || !response.data) {
    throw new Error(
      response?.message || "No se pudo obtener la disponibilidad de la agenda."
    );
  }

  const normalized: PublicScheduleData = {
    timezone: response.data.timezone || DEFAULT_TIMEZONE,
    slotIntervalMinutes: response.data.slotIntervalMinutes,
    workingHours: response.data.workingHours ?? {},
    busyBlocks: Array.isArray(response.data.busyBlocks)
      ? response.data.busyBlocks
      : [],
  };

  weekScheduleCache.set(cacheKey, normalized);
  return normalized;
}
