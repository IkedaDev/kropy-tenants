import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import type {
  AgendaServiceItem,
  DaySchedule,
  PublicScheduleData,
  SelectedSlotInfo,
} from "../types";
import {
  fetchPublicWeekSchedule,
  getCachedWeekSchedule,
} from "../api/scheduleClient";
import { requestOfferQuote, type PublicQuoteResult } from "../api/quoteClient";
import {
  buildWeekSchedule,
  formatMinutesToHHMM,
} from "../utils/scheduleEngine";
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  buildZonedSlotTimestamp,
  formatWeekRangeLabel,
  getMondayOfWeekKey,
  getZonedDateParts,
} from "../utils/timezone";
import {
  evaluateServiceOffersAt,
  formatClpAmount,
  getServiceCardOfferBadge,
  hasOfferSchedule,
  isOfferCurrentlyValid,
  isOfferTargetingService,
} from "../utils/offers";
import {
  buildBookingWhatsappUrl,
  buildGeneralWhatsappUrl,
} from "../utils/whatsapp";
import {
  AgendaErrorState,
  AgendaLoadingSkeleton,
} from "./AgendaStates";
import "../styles/agenda.scss";

export interface AgendaCalendarProps {
  whatsappPhone?: string;
  services?: AgendaServiceItem[];
  offers?: PublicActiveOffer[];
}

interface CouponState {
  status: "idle" | "loading" | "applied" | "rejected" | "fallback";
  code: string | null;
  message: string | null;
  quote: PublicQuoteResult["quote"];
}

interface DayTimeSlotPill {
  id: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  available: boolean;
  isHappyHour: boolean;
}

const INITIAL_COUPON_STATE: CouponState = {
  status: "idle",
  code: null,
  message: null,
  quote: null,
};

function buildDayTimeSlots(
  day: DaySchedule,
  intervalMinutes: number,
  timezone: string,
  selectedService: AgendaServiceItem | null,
  offers: PublicActiveOffer[],
  now: Date
): DayTimeSlotPill[] {
  const step = Math.max(15, intervalMinutes || 30);
  const byStart = new Map<number, DayTimeSlotPill>();

  for (const slot of day.availableSlots) {
    let isHappyHour = false;
    if (selectedService && offers.length > 0) {
      const ts = buildZonedSlotTimestamp(day.dateKey, slot.startMin, timezone);
      const evaluation = evaluateServiceOffersAt(selectedService, offers, {
        now,
        scheduleAt: ts.date,
      });
      isHappyHour = evaluation.isHappyHour && evaluation.discountAmount > 0;
    }

    byStart.set(slot.startMin, {
      id: slot.id,
      startMin: slot.startMin,
      endMin: slot.endMin,
      startLabel: slot.startLabel,
      endLabel: slot.endLabel,
      available: true,
      isHappyHour,
    });
  }

  for (const seg of day.segments) {
    if (seg.kind !== "busy" && seg.kind !== "past") continue;
    for (let cursor = seg.startMin; cursor + step <= seg.endMin; cursor += step) {
      if (byStart.has(cursor)) continue;
      const endMin = cursor + step;
      byStart.set(cursor, {
        id: `${day.dateKey}-${cursor}-${seg.kind}`,
        startMin: cursor,
        endMin,
        startLabel: formatMinutesToHHMM(cursor),
        endLabel: formatMinutesToHHMM(endMin),
        available: false,
        isHappyHour: false,
      });
    }
  }

  return Array.from(byStart.values()).sort((a, b) => a.startMin - b.startMin);
}

export const AgendaCalendar: React.FC<AgendaCalendarProps> = ({
  whatsappPhone,
  services = [],
  offers = [],
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [timezone, setTimezone] = useState<string>(DEFAULT_TIMEZONE);

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    () => services[0]?.id ?? null
  );
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlotInfo | null>(null);
  const [clientName, setClientName] = useState<string>("");
  const [clientNotes, setClientNotes] = useState<string>("");

  const [couponOpen, setCouponOpen] = useState<boolean>(false);
  const [couponInput, setCouponInput] = useState<string>("");
  const [couponState, setCouponState] = useState<CouponState>(INITIAL_COUPON_STATE);
  const [couponResetNotice, setCouponResetNotice] = useState<string | null>(null);
  const couponAbortRef = useRef<AbortController | null>(null);

  // Preselección de servicio desde ?service=<id> (enlace directo desde tarjetas del Home)
  useEffect(() => {
    if (typeof window === "undefined" || services.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("service")?.trim();
    if (!requestedId) return;
    const match = services.find(
      (s) => s.id.toLowerCase() === requestedId.toLowerCase()
    );
    if (match) {
      setSelectedServiceId(match.id);
    }
  }, [services]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null,
    [services, selectedServiceId]
  );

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
    () =>
      getCachedWeekSchedule(weekStartKey, addDaysToDateKey(weekStartKey, 6)) ??
      null
  );
  const [loading, setLoading] = useState<boolean>(!scheduleData);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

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

  useEffect(() => {
    if (!model) return;
    const isInsideWeek = model.days.some((d) => d.dateKey === selectedDateKey);
    if (isInsideWeek) return;

    const todayInWeek = model.days.find((d) => d.isToday);
    if (todayInWeek && todayInWeek.hasAvailableSlots) {
      setSelectedDateKey(todayInWeek.dateKey);
      return;
    }

    const firstAvailable = model.days.find((d) => d.hasAvailableSlots);
    setSelectedDateKey(
      firstAvailable
        ? firstAvailable.dateKey
        : todayInWeek
          ? todayInWeek.dateKey
          : model.days[0].dateKey
    );
  }, [model, selectedDateKey]);

  const activeDay = useMemo(() => {
    if (!model) return null;
    return model.days.find((d) => d.dateKey === selectedDateKey) ?? model.days[0] ?? null;
  }, [model, selectedDateKey]);

  const activeDaySlots = useMemo(() => {
    if (!activeDay || !model) return [];
    return buildDayTimeSlots(
      activeDay,
      model.slotIntervalMinutes,
      model.timezone,
      selectedService,
      offers,
      now
    );
  }, [activeDay, model, selectedService, offers, now]);

  const clearCoupon = useCallback((notice?: string) => {
    couponAbortRef.current?.abort();
    couponAbortRef.current = null;
    setCouponState((prev) => {
      if (prev.status === "applied" || prev.status === "fallback") {
        setCouponResetNotice(
          notice ??
            "Al cambiar de servicio u horario, vuelve a aplicar tu código para validar el descuento."
        );
      } else {
        setCouponResetNotice(null);
      }
      return INITIAL_COUPON_STATE;
    });
  }, []);

  const handleSelectService = useCallback(
    (serviceId: string) => {
      if (serviceId === selectedServiceId) return;
      setSelectedServiceId(serviceId);
      clearCoupon();
    },
    [selectedServiceId, clearCoupon]
  );

  const handleSelectDay = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
  }, []);

  const handleSelectSlot = useCallback(
    (day: DaySchedule, pill: DayTimeSlotPill) => {
      if (!pill.available || !model) return;
      const ts = buildZonedSlotTimestamp(
        day.dateKey,
        pill.startMin,
        model.timezone
      );
      setSelectedSlot({
        id: pill.id,
        dateKey: day.dateKey,
        fullDateLabel: day.fullDateLabel,
        startMin: pill.startMin,
        endMin: pill.endMin,
        startLabel: pill.startLabel,
        endLabel: pill.endLabel,
        scheduleAtIso: ts.iso,
        scheduleAtDate: ts.date,
      });
      setSelectedDateKey(day.dateKey);
      clearCoupon();
    },
    [model, clearCoupon]
  );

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

  const handleApplyCoupon = useCallback(
    async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!selectedService || couponState.status === "loading") return;

      const normalizedCode = couponInput.trim().toUpperCase();
      if (!normalizedCode) {
        setCouponState({
          status: "rejected",
          code: null,
          message: "Ingresa un código de descuento antes de aplicar.",
          quote: null,
        });
        return;
      }

      couponAbortRef.current?.abort();
      const controller = new AbortController();
      couponAbortRef.current = controller;

      setCouponResetNotice(null);
      setCouponState({
        status: "loading",
        code: normalizedCode,
        message: null,
        quote: null,
      });

      try {
        const result = await requestOfferQuote(
          {
            item_id: selectedService.id,
            quantity: 1,
            schedule_at: selectedSlot?.scheduleAtIso ?? null,
            coupon_code: normalizedCode,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (result.mode === "fallback") {
          setCouponState({
            status: "fallback",
            code: normalizedCode,
            message:
              result.message ||
              "No fue posible validar el código en línea. Lo incluiremos en tu mensaje de WhatsApp.",
            quote: result.quote,
          });
          return;
        }

        if (result.coupon_applied && result.quote) {
          setCouponState({
            status: "applied",
            code: result.coupon_code ?? normalizedCode,
            message: result.message || "Código de descuento aplicado.",
            quote: result.quote,
          });
          return;
        }

        setCouponState({
          status: "rejected",
          code: null,
          message:
            result.message ||
            "El código no es válido o no aplica para este servicio y horario.",
          quote: result.quote,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setCouponState({
          status: "fallback",
          code: normalizedCode,
          message:
            "No fue posible validar el código en línea. Lo incluiremos en tu mensaje de WhatsApp.",
          quote: null,
        });
      }
    },
    [selectedService, selectedSlot, couponInput, couponState.status]
  );

  const handleRemoveCoupon = useCallback(() => {
    couponAbortRef.current?.abort();
    setCouponInput("");
    setCouponResetNotice(null);
    setCouponState(INITIAL_COUPON_STATE);
  }, []);

  const selectedServiceBadge = useMemo(() => {
    if (!selectedService) return null;
    return getServiceCardOfferBadge(selectedService, offers, now);
  }, [selectedService, offers, now]);

  const hasHappyHourForService = useMemo(() => {
    if (!selectedService) return false;
    return offers.some(
      (offer) =>
        isOfferCurrentlyValid(offer, now) &&
        hasOfferSchedule(offer) &&
        isOfferTargetingService(offer, selectedService)
    );
  }, [offers, selectedService, now]);

  const localOfferEval = useMemo(() => {
    if (!selectedService) return null;
    return evaluateServiceOffersAt(selectedService, offers, {
      now,
      scheduleAt: selectedSlot?.scheduleAtDate ?? null,
    });
  }, [selectedService, offers, now, selectedSlot]);

  const pricingSummary = useMemo(() => {
    if (!selectedService) return null;

    if (couponState.status === "applied" && couponState.quote) {
      const q = couponState.quote;
      const offerNames = q.applied_offers
        .map((o) => (o.code ? `${o.name} (${o.code})` : o.name))
        .join(" + ");
      return {
        currency: q.currency || selectedService.currency,
        basePrice: q.subtotal,
        discountAmount: q.discount_total,
        finalPrice: q.final_total,
        benefitLabel:
          offerNames || (couponState.code ? `Cupón ${couponState.code}` : "Descuento aplicado"),
        isCoupon: true,
        isHappyHour: false,
      };
    }

    if (localOfferEval && localOfferEval.discountAmount > 0 && localOfferEval.appliedOffer) {
      return {
        currency: localOfferEval.currency,
        basePrice: localOfferEval.basePrice,
        discountAmount: localOfferEval.discountAmount,
        finalPrice: localOfferEval.finalPrice,
        benefitLabel: localOfferEval.isHappyHour
          ? `Happy Hour · ${localOfferEval.appliedOffer.name}`
          : localOfferEval.appliedOffer.name,
        isCoupon: false,
        isHappyHour: localOfferEval.isHappyHour,
      };
    }

    return {
      currency: selectedService.currency,
      basePrice: selectedService.basePrice,
      discountAmount: 0,
      finalPrice: selectedService.basePrice,
      benefitLabel: null,
      isCoupon: false,
      isHappyHour: false,
    };
  }, [selectedService, couponState, localOfferEval]);

  const whatsappHref = useMemo(() => {
    if (!selectedService || !pricingSummary) {
      return buildGeneralWhatsappUrl(whatsappPhone);
    }

    return buildBookingWhatsappUrl({
      phone: whatsappPhone,
      clientName,
      notes: clientNotes,
      serviceName: selectedService.name,
      durationLabel: selectedService.duration,
      fullDateLabel: selectedSlot?.fullDateLabel,
      timeLabel: selectedSlot?.startLabel,
      basePriceFormatted: formatClpAmount(
        pricingSummary.basePrice,
        pricingSummary.currency
      ),
      discountLabel: pricingSummary.benefitLabel,
      discountAmountFormatted:
        pricingSummary.discountAmount > 0
          ? formatClpAmount(pricingSummary.discountAmount, pricingSummary.currency)
          : null,
      couponCode: couponState.code,
      couponFallbackPending: couponState.status === "fallback",
      finalPriceFormatted: formatClpAmount(
        pricingSummary.finalPrice,
        pricingSummary.currency
      ),
    });
  }, [
    selectedService,
    pricingSummary,
    selectedSlot,
    whatsappPhone,
    couponState,
    clientName,
    clientNotes,
  ]);

  const headerRangeLabel =
    model?.rangeLabel ?? formatWeekRangeLabel(weekStartKey, weekEndKey);

  const canSubmit = Boolean(selectedSlot);

  return (
    <div className="an-booking-layout">
      {/* COLUMNA IZQUIERDA: Calendario limpio */}
      <section className="an-cal-card" aria-label="Agenda pública de disponibilidad">
        <header className="an-cal-card__header">
          <div className="an-cal-card__heading">
            <span className="an-cal-card__eyebrow">Agenda Anami Masoterapia</span>
            <h2 className="an-cal-card__range">{headerRangeLabel}</h2>
          </div>

          <div className="an-cal-card__nav" role="group" aria-label="Navegación de semanas">
            <button
              type="button"
              className="an-cal-nav-btn"
              onClick={handlePrevWeek}
              disabled={!canGoPrev || loading}
            >
              ← Anterior
            </button>
            <button
              type="button"
              className={`an-cal-nav-btn ${isCurrentWeek ? "is-current" : ""}`}
              onClick={handleToday}
              disabled={loading}
            >
              Hoy
            </button>
            <button
              type="button"
              className="an-cal-nav-btn"
              onClick={handleNextWeek}
              disabled={loading}
            >
              Siguiente →
            </button>
          </div>
        </header>

        <div className="an-cal-card__divider" aria-hidden="true" />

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
            {/* Franja de 7 días */}
            <div className="an-cal-days" role="tablist" aria-label="Días de la semana">
              {model.days.map((day) => {
                const isSelected = activeDay?.dateKey === day.dateKey;
                const noSlots = day.availableCount === 0;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`an-cal-day ${isSelected ? "is-selected" : ""} ${noSlots ? "is-empty" : ""}`}
                    onClick={() => handleSelectDay(day.dateKey)}
                  >
                    <span className="an-cal-day__weekday">{day.shortName}</span>
                    <span className="an-cal-day__num">{day.dayNumber}</span>
                    <span className="an-cal-day__meta">
                      {day.availableCount > 0
                        ? `${day.availableCount} disp.`
                        : "Sin cupos"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Grilla de horarios del día seleccionado */}
            {activeDay && activeDaySlots.length > 0 ? (
              <div
                className="an-cal-slots"
                role="radiogroup"
                aria-label={`Horarios para ${activeDay.fullDateLabel}`}
              >
                {activeDaySlots.map((slot) => {
                  const isSelected = selectedSlot?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!slot.available}
                      className={[
                        "an-cal-slot",
                        slot.available ? "is-available" : "is-busy",
                        isSelected ? "is-selected" : "",
                        slot.isHappyHour ? "is-happy-hour" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => handleSelectSlot(activeDay, slot)}
                      title={
                        slot.available
                          ? slot.isHappyHour
                            ? `${slot.startLabel} hrs · Happy Hour disponible`
                            : `Seleccionar ${slot.startLabel} hrs`
                          : `${slot.startLabel} hrs · No disponible`
                      }
                    >
                      <span className="an-cal-slot__time">{slot.startLabel}</span>
                      {slot.isHappyHour && slot.available && (
                        <span className="an-cal-slot__dot" aria-label="Happy Hour" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="an-cal-empty-day" role="status">
                <p>
                  {activeDay?.isClosedDay
                    ? "No hay atención programada para este día."
                    : "No quedan cupos disponibles para este día."}
                </p>
                {!model.hasAnyAvailableSlot && (
                  <button
                    type="button"
                    className="an-cal-nav-btn"
                    onClick={handleNextWeek}
                  >
                    Ver próxima semana →
                  </button>
                )}
              </div>
            )}

            <footer className="an-cal-card__footer">
              <span>
                Disponibilidad en tiempo real · Zona horaria:{" "}
                <strong>{model.timezone}</strong>
              </span>
              {hasHappyHourForService && (
                <span className="an-cal-card__hh-hint">
                  <span className="an-cal-slot__dot" aria-hidden="true" />
                  Happy Hour activo
                </span>
              )}
            </footer>
          </>
        )}
      </section>

      {/* COLUMNA DERECHA: Reserva rápida */}
      <aside className="an-form-card" aria-labelledby="quick-booking-heading">
        <header className="an-form-card__header">
          <span className="an-form-card__eyebrow">Reserva rápida</span>
          <h2 id="quick-booking-heading" className="an-form-card__title">
            Completa tu solicitud
          </h2>
        </header>

        <div className="an-form-card__fields">
          {services.length > 0 && (
            <div className="an-field">
              <label htmlFor="an-service-select" className="an-field__label">
                Servicio
              </label>
              <div className="an-select-wrap">
                <select
                  id="an-service-select"
                  className="an-field__control an-field__select"
                  value={selectedService?.id ?? ""}
                  onChange={(e) => handleSelectService(e.target.value)}
                >
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} ({service.duration}) —{" "}
                      {formatClpAmount(service.basePrice, service.currency)}
                    </option>
                  ))}
                </select>
              </div>
              {selectedServiceBadge && (
                <p
                  className={`an-field__badge an-field__badge--${selectedServiceBadge.kind}`}
                >
                  {selectedServiceBadge.kind === "happy_hour"
                    ? `Happy Hour · ${selectedServiceBadge.scheduleLabel} · ${selectedServiceBadge.discountLabel}`
                    : `${selectedServiceBadge.offerName} · ${selectedServiceBadge.discountLabel}`}
                </p>
              )}
            </div>
          )}

          <div className="an-field">
            <label htmlFor="an-client-name" className="an-field__label">
              Tu nombre
            </label>
            <input
              id="an-client-name"
              type="text"
              className="an-field__control"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ej. Camila Rojas"
              maxLength={80}
              autoComplete="name"
            />
          </div>

          <div className="an-field">
            <label htmlFor="an-client-notes" className="an-field__label">
              Detalle o preferencia (opcional)
            </label>
            <input
              id="an-client-notes"
              type="text"
              className="an-field__control"
              value={clientNotes}
              onChange={(e) => setClientNotes(e.target.value)}
              placeholder="Ej. Sede Temuco, molestia en espalda alta"
              maxLength={160}
            />
          </div>

          {/* Cupón opcional discreto */}
          {selectedService && (
            <div className="an-coupon-mini">
              {!couponOpen && couponState.status !== "applied" ? (
                <button
                  type="button"
                  className="an-coupon-mini__toggle"
                  onClick={() => setCouponOpen(true)}
                >
                  ¿Tienes un código de descuento?
                </button>
              ) : (
                <form className="an-coupon-mini__form" onSubmit={handleApplyCoupon}>
                  <label htmlFor="an-coupon-input" className="an-field__label">
                    Código de descuento
                  </label>
                  <div className="an-coupon-mini__row">
                    <input
                      id="an-coupon-input"
                      type="text"
                      className="an-field__control"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Ej. BIENVENIDA15"
                      maxLength={40}
                      autoComplete="off"
                      disabled={couponState.status === "loading"}
                    />
                    <button
                      type="submit"
                      className="an-coupon-mini__btn"
                      disabled={
                        couponState.status === "loading" || !couponInput.trim()
                      }
                    >
                      {couponState.status === "loading" ? "…" : "Aplicar"}
                    </button>
                  </div>

                  {couponState.status === "applied" && couponState.code && (
                    <div className="an-coupon-mini__msg an-coupon-mini__msg--ok" role="status">
                      <span>
                        Código <strong>{couponState.code}</strong> aplicado.
                      </span>
                      <button
                        type="button"
                        className="an-coupon-mini__remove"
                        onClick={handleRemoveCoupon}
                      >
                        Quitar
                      </button>
                    </div>
                  )}

                  {couponState.status === "rejected" && couponState.message && (
                    <p className="an-coupon-mini__msg an-coupon-mini__msg--err" role="alert">
                      {couponState.message}
                    </p>
                  )}

                  {couponState.status === "fallback" && couponState.message && (
                    <div className="an-coupon-mini__msg an-coupon-mini__msg--info" role="status">
                      <span>{couponState.message}</span>
                      <button
                        type="button"
                        className="an-coupon-mini__remove"
                        onClick={handleRemoveCoupon}
                      >
                        Quitar
                      </button>
                    </div>
                  )}
                </form>
              )}

              {couponResetNotice && (
                <p className="an-coupon-mini__msg an-coupon-mini__msg--info" role="status">
                  {couponResetNotice}
                </p>
              )}
            </div>
          )}

          {/* Caja de estado / resumen */}
          <div className={`an-selection-box ${canSubmit ? "is-ready" : ""}`} role="status">
            {selectedSlot ? (
              <>
                <div className="an-selection-box__slot">
                  <span className="an-selection-box__label">Horario seleccionado</span>
                  <strong>
                    {selectedSlot.fullDateLabel} · {selectedSlot.startLabel} hrs
                  </strong>
                </div>
                {pricingSummary && (
                  <div className="an-selection-box__price an-tabular">
                    {pricingSummary.discountAmount > 0 ? (
                      <>
                        <span className="an-selection-box__old">
                          {formatClpAmount(
                            pricingSummary.basePrice,
                            pricingSummary.currency
                          )}
                        </span>
                        <strong>
                          {formatClpAmount(
                            pricingSummary.finalPrice,
                            pricingSummary.currency
                          )}
                        </strong>
                      </>
                    ) : (
                      <strong>
                        {formatClpAmount(
                          pricingSummary.finalPrice,
                          pricingSummary.currency
                        )}
                      </strong>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="an-selection-box__placeholder">
                Selecciona un día y un horario disponible en el calendario para continuar.
              </p>
            )}
          </div>

          {canSubmit ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="an-submit-btn is-ready"
            >
              Solicitar hora seleccionada
            </a>
          ) : (
            <button
              type="button"
              className="an-submit-btn"
              disabled
              aria-disabled="true"
            >
              Solicitar hora seleccionada
            </button>
          )}

          <p className="an-form-card__alt">
            ¿Prefieres coordinar directo?{" "}
            <a
              href={buildGeneralWhatsappUrl(whatsappPhone)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Escribir por WhatsApp
            </a>
          </p>
        </div>
      </aside>
    </div>
  );
};

export default AgendaCalendar;
