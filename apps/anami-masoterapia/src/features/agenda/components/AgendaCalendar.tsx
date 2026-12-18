import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { PublicScheduleData } from "../types";
import {
  fetchPublicWeekSchedule,
  getCachedWeekSchedule,
} from "../api/scheduleClient";
import { buildWeekSchedule } from "../utils/scheduleEngine";
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  formatWeekRangeLabel,
  getMondayOfWeekKey,
  getZonedDateParts,
} from "../utils/timezone";
import { AgendaHeader } from "./AgendaHeader";
import { DesktopWeekGrid } from "./DesktopWeekGrid";
import { MobileDayView } from "./MobileDayView";
import {
  AgendaEmptyBanner,
  AgendaErrorState,
  AgendaLoadingSkeleton,
} from "./AgendaStates";
import "../styles/agenda.scss";

export interface AgendaCalendarProps {
  whatsappPhone?: string;
}

export const AgendaCalendar: React.FC<AgendaCalendarProps> = ({
  whatsappPhone,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [timezone, setTimezone] = useState<string>(DEFAULT_TIMEZONE);

  const todayParts = useMemo(
    () => getZonedDateParts(now, timezone),
    [now, timezone]
  );
  const currentWeekMondayKey = useMemo(
    () => getMondayOfWeekKey(todayParts.dateKey),
    [todayParts.dateKey]
  );

  const [weekStartKey, setWeekStartKey] = useState<string>(() =>
    getMondayOfWeekKey(getZonedDateParts(new Date(), DEFAULT_TIMEZONE).dateKey)
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    () => getZonedDateParts(new Date(), DEFAULT_TIMEZONE).dateKey
  );

  const weekEndKey = useMemo(
    () => addDaysToDateKey(weekStartKey, 6),
    [weekStartKey]
  );

  const [scheduleData, setScheduleData] = useState<PublicScheduleData | null>(
    () => getCachedWeekSchedule(weekStartKey, addDaysToDateKey(weekStartKey, 6)) ?? null
  );
  const [loading, setLoading] = useState<boolean>(!scheduleData);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  // Actualizar reloj local cada 60s para mantener precisa la línea de hora actual y cortes pasados
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Cargar disponibilidad semanal con AbortController + caché en memoria
  useEffect(() => {
    const controller = new AbortController();
    const forceRefresh = reloadToken > 0;
    const cached = !forceRefresh
      ? getCachedWeekSchedule(weekStartKey, weekEndKey)
      : undefined;

    if (cached) {
      setScheduleData(cached);
      setTimezone(cached.timezone || DEFAULT_TIMEZONE);
      setError(null);
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError(null);

    fetchPublicWeekSchedule(weekStartKey, weekEndKey, {
      signal: controller.signal,
      forceRefresh,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setScheduleData(data);
        setTimezone(data.timezone || DEFAULT_TIMEZONE);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        const message =
          err instanceof Error && err.message
            ? "Ocurrió un problema al consultar los horarios. Intenta nuevamente en unos segundos."
            : "No fue posible conectar con el servicio de agenda.";
        setError(message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [weekStartKey, weekEndKey, reloadToken]);

  const model = useMemo(() => {
    if (!scheduleData) return null;
    return buildWeekSchedule({
      weekStartKey,
      schedule: scheduleData,
      now,
    });
  }, [weekStartKey, scheduleData, now]);

  // Mantener seleccionado un día válido dentro de la semana visible (preferir hoy o primer día con cupos)
  useEffect(() => {
    if (!model) return;
    const isInsideWeek = model.days.some((d) => d.dateKey === selectedDateKey);
    if (isInsideWeek) return;

    const todayInWeek = model.days.find((d) => d.isToday);
    if (todayInWeek) {
      setSelectedDateKey(todayInWeek.dateKey);
      return;
    }

    const firstAvailable = model.days.find((d) => d.hasAvailableSlots);
    setSelectedDateKey(
      firstAvailable ? firstAvailable.dateKey : model.days[0].dateKey
    );
  }, [model, selectedDateKey]);

  const canGoPrev = weekStartKey > currentWeekMondayKey;
  const isCurrentWeek = weekStartKey === currentWeekMondayKey;

  const handlePrevWeek = useCallback(() => {
    if (!canGoPrev) return;
    setReloadToken(0);
    setWeekStartKey((prev) => {
      const candidate = addDaysToDateKey(prev, -7);
      return candidate < currentWeekMondayKey ? currentWeekMondayKey : candidate;
    });
  }, [canGoPrev, currentWeekMondayKey]);

  const handleNextWeek = useCallback(() => {
    setReloadToken(0);
    setWeekStartKey((prev) => addDaysToDateKey(prev, 7));
  }, []);

  const handleToday = useCallback(() => {
    setReloadToken(0);
    setWeekStartKey(currentWeekMondayKey);
    setSelectedDateKey(todayParts.dateKey);
  }, [currentWeekMondayKey, todayParts.dateKey]);

  const handleRetry = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  const headerRangeLabel =
    model?.rangeLabel ?? formatWeekRangeLabel(weekStartKey, weekEndKey);

  return (
    <section className="an-agenda" aria-label="Agenda pública de disponibilidad">
      <AgendaHeader
        rangeLabel={headerRangeLabel}
        canGoPrev={canGoPrev}
        isCurrentWeek={isCurrentWeek}
        loading={loading}
        whatsappPhone={whatsappPhone}
        onPrevWeek={handlePrevWeek}
        onToday={handleToday}
        onNextWeek={handleNextWeek}
      />

      {loading && <AgendaLoadingSkeleton />}

      {!loading && error && (
        <AgendaErrorState
          message={error}
          whatsappPhone={whatsappPhone}
          onRetry={handleRetry}
        />
      )}

      {!loading && !error && model && (
        <>
          {!model.hasAnyAvailableSlot && (
            <AgendaEmptyBanner
              allDaysClosed={model.allDaysClosed}
              whatsappPhone={whatsappPhone}
              onNextWeek={handleNextWeek}
            />
          )}

          {!model.allDaysClosed && (
            <>
              <DesktopWeekGrid model={model} whatsappPhone={whatsappPhone} />
              <MobileDayView
                model={model}
                selectedDateKey={selectedDateKey}
                whatsappPhone={whatsappPhone}
                onSelectDate={setSelectedDateKey}
              />
            </>
          )}
        </>
      )}
    </section>
  );
};

export default AgendaCalendar;
