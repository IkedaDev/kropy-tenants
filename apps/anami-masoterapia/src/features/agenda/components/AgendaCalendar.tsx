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
import { requestOfferQuote } from "../api/quoteClient";
import { buildWeekSchedule } from "../utils/scheduleEngine";
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  buildZonedSlotTimestamp,
  getMondayOfWeekKey,
  getZonedDateParts,
  parseDateKey,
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
import { ServiceSelect } from "./ServiceSelect";
import "../styles/agenda.scss";

export interface AgendaCalendarProps {
  siteName?: string;
  whatsappPhone?: string;
  services?: AgendaServiceItem[];
  offers?: PublicActiveOffer[];
}

interface SelectedServiceEntry {
  serviceId: string;
  quantity: number;
}

interface AggregatedCouponQuote {
  currency: string;
  subtotal: number;
  discountTotal: number;
  finalTotal: number;
  benefitLabel: string;
}

interface CouponState {
  status: "idle" | "loading" | "applied" | "rejected" | "fallback";
  code: string | null;
  message: string | null;
  quote: AggregatedCouponQuote | null;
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

const SHORT_MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

function formatCompactWeekRange(startKey: string, endKey: string): string {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  const sMonth = SHORT_MONTHS_ES[s.month - 1] ?? "";
  const eMonth = SHORT_MONTHS_ES[e.month - 1] ?? "";

  if (s.year === e.year && s.month === e.month) {
    return `${s.day} – ${e.day} ${eMonth}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${sMonth} – ${e.day} ${eMonth}`;
  }
  return `${s.day} ${sMonth} – ${e.day} ${eMonth} ${e.year}`;
}

function buildDayTimeSlots(
  day: DaySchedule,
  timezone: string,
  selectedServices: AgendaServiceItem[],
  offers: PublicActiveOffer[],
  now: Date
): DayTimeSlotPill[] {
  return day.availableSlots.map((slot) => {
    let isHappyHour = false;
    if (selectedServices.length > 0 && offers.length > 0) {
      const ts = buildZonedSlotTimestamp(day.dateKey, slot.startMin, timezone);
      isHappyHour = selectedServices.some((svc) => {
        const evaluation = evaluateServiceOffersAt(svc, offers, {
          now,
          scheduleAt: ts.date,
        });
        return evaluation.isHappyHour && evaluation.discountAmount > 0;
      });
    }

    return {
      id: slot.id,
      startMin: slot.startMin,
      endMin: slot.endMin,
      startLabel: slot.startLabel,
      endLabel: slot.endLabel,
      available: true,
      isHappyHour,
    };
  });
}

export const AgendaCalendar: React.FC<AgendaCalendarProps> = ({
  siteName = "Anami Masoterapia",
  whatsappPhone,
  services = [],
  offers = [],
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [timezone, setTimezone] = useState<string>(DEFAULT_TIMEZONE);

  const [selectedItems, setSelectedItems] = useState<SelectedServiceEntry[]>(
    () => (services[0] ? [{ serviceId: services[0].id, quantity: 1 }] : [])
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
      setSelectedItems([{ serviceId: match.id, quantity: 1 }]);
    }
  }, [services]);

  const serviceById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const resolvedSelectedLines = useMemo(() => {
    return selectedItems
      .map((entry) => {
        const service = serviceById.get(entry.serviceId);
        if (!service || entry.quantity <= 0) return null;
        return { service, quantity: entry.quantity };
      })
      .filter(
        (line): line is { service: AgendaServiceItem; quantity: number } =>
          line !== null
      );
  }, [selectedItems, serviceById]);

  const selectedQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of resolvedSelectedLines) {
      map[line.service.id] = line.quantity;
    }
    return map;
  }, [resolvedSelectedLines]);

  const selectedServicesList = useMemo(
    () => resolvedSelectedLines.map((l) => l.service),
    [resolvedSelectedLines]
  );

  const totalSessionsCount = useMemo(
    () => resolvedSelectedLines.reduce((acc, l) => acc + l.quantity, 0),
    [resolvedSelectedLines]
  );

  const totalDurationMinutes = useMemo(
    () =>
      resolvedSelectedLines.reduce(
        (acc, l) => acc + l.service.durationMinutes * l.quantity,
        0
      ),
    [resolvedSelectedLines]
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
      model.timezone,
      selectedServicesList,
      offers,
      now
    );
  }, [activeDay, model, selectedServicesList, offers, now]);

  const clearCoupon = useCallback((notice?: string) => {
    couponAbortRef.current?.abort();
    couponAbortRef.current = null;
    setCouponState((prev) => {
      if (prev.status === "applied" || prev.status === "fallback") {
        setCouponResetNotice(
          notice ??
            "Al cambiar servicios u horario, vuelve a aplicar tu código para validar el descuento."
        );
      } else {
        setCouponResetNotice(null);
      }
      return INITIAL_COUPON_STATE;
    });
  }, []);

  const handleAddService = useCallback(
    (serviceId: string) => {
      setSelectedItems((prev) => {
        const existing = prev.find((item) => item.serviceId === serviceId);
        if (existing) {
          return prev.map((item) =>
            item.serviceId === serviceId
              ? { ...item, quantity: Math.min(10, item.quantity + 1) }
              : item
          );
        }
        return [...prev, { serviceId, quantity: 1 }];
      });
      clearCoupon();
    },
    [clearCoupon]
  );

  const handleChangeQuantity = useCallback(
    (serviceId: string, delta: number) => {
      setSelectedItems((prev) => {
        const updated = prev
          .map((item) =>
            item.serviceId === serviceId
              ? { ...item, quantity: Math.min(10, item.quantity + delta) }
              : item
          )
          .filter((item) => item.quantity > 0);
        return updated;
      });
      clearCoupon();
    },
    [clearCoupon]
  );

  const handleRemoveService = useCallback(
    (serviceId: string) => {
      setSelectedItems((prev) =>
        prev.filter((item) => item.serviceId !== serviceId)
      );
      clearCoupon();
    },
    [clearCoupon]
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
      if (resolvedSelectedLines.length === 0 || couponState.status === "loading") {
        return;
      }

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
        const results = await Promise.all(
          resolvedSelectedLines.map((line) =>
            requestOfferQuote(
              {
                item_id: line.service.id,
                quantity: line.quantity,
                schedule_at: selectedSlot?.scheduleAtIso ?? null,
                coupon_code: normalizedCode,
              },
              controller.signal
            )
          )
        );

        if (controller.signal.aborted) return;

        const hasFallback = results.some((r) => r.mode === "fallback");
        const appliedResults = results.filter((r) => r.coupon_applied && r.quote);

        if (appliedResults.length > 0) {
          let subtotal = 0;
          let discountTotal = 0;
          let finalTotal = 0;
          const offerLabels = new Set<string>();
          const currency =
            appliedResults[0].quote?.currency ||
            resolvedSelectedLines[0].service.currency;

          resolvedSelectedLines.forEach((line, idx) => {
            const res = results[idx];
            if (res?.coupon_applied && res.quote) {
              subtotal += res.quote.subtotal;
              discountTotal += res.quote.discount_total;
              finalTotal += res.quote.final_total;
              for (const o of res.quote.applied_offers) {
                offerLabels.add(o.code ? `${o.name} (${o.code})` : o.name);
              }
            } else {
              const localEval = evaluateServiceOffersAt(line.service, offers, {
                now,
                scheduleAt: selectedSlot?.scheduleAtDate ?? null,
              });
              subtotal += localEval.basePrice * line.quantity;
              discountTotal += localEval.discountAmount * line.quantity;
              finalTotal += localEval.finalPrice * line.quantity;
              if (localEval.discountAmount > 0 && localEval.appliedOffer) {
                offerLabels.add(localEval.appliedOffer.name);
              }
            }
          });

          setCouponState({
            status: "applied",
            code: appliedResults[0].coupon_code ?? normalizedCode,
            message: "Código de descuento aplicado.",
            quote: {
              currency,
              subtotal,
              discountTotal,
              finalTotal,
              benefitLabel:
                Array.from(offerLabels).join(" + ") || `Cupón ${normalizedCode}`,
            },
          });
          return;
        }

        if (hasFallback) {
          setCouponState({
            status: "fallback",
            code: normalizedCode,
            message:
              "No fue posible validar el código en línea. Lo incluiremos en tu mensaje de WhatsApp.",
            quote: null,
          });
          return;
        }

        setCouponState({
          status: "rejected",
          code: null,
          message:
            results[0]?.message ||
            "El código no es válido o no aplica para los servicios y horario elegidos.",
          quote: null,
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
    [resolvedSelectedLines, selectedSlot, couponInput, couponState.status, offers, now]
  );

  const handleRemoveCoupon = useCallback(() => {
    couponAbortRef.current?.abort();
    setCouponInput("");
    setCouponResetNotice(null);
    setCouponState(INITIAL_COUPON_STATE);
  }, []);

  const hasHappyHourForSelection = useMemo(() => {
    if (selectedServicesList.length === 0) return false;
    return selectedServicesList.some((svc) =>
      offers.some(
        (offer) =>
          isOfferCurrentlyValid(offer, now) &&
          hasOfferSchedule(offer) &&
          isOfferTargetingService(offer, svc)
      )
    );
  }, [offers, selectedServicesList, now]);

  const pricingSummary = useMemo(() => {
    if (resolvedSelectedLines.length === 0) return null;

    if (couponState.status === "applied" && couponState.quote) {
      const q = couponState.quote;
      return {
        currency: q.currency,
        basePrice: q.subtotal,
        discountAmount: q.discountTotal,
        finalPrice: q.finalTotal,
        benefitLabel: q.benefitLabel,
        isCoupon: true,
        isHappyHour: false,
      };
    }

    const currency = resolvedSelectedLines[0].service.currency;
    let basePrice = 0;
    let discountAmount = 0;
    let finalPrice = 0;
    let hasHappyHour = false;
    const labels = new Set<string>();

    for (const line of resolvedSelectedLines) {
      const evaluation = evaluateServiceOffersAt(line.service, offers, {
        now,
        scheduleAt: selectedSlot?.scheduleAtDate ?? null,
      });
      basePrice += evaluation.basePrice * line.quantity;
      discountAmount += evaluation.discountAmount * line.quantity;
      finalPrice += evaluation.finalPrice * line.quantity;

      if (evaluation.discountAmount > 0 && evaluation.appliedOffer) {
        if (evaluation.isHappyHour) hasHappyHour = true;
        labels.add(
          evaluation.isHappyHour
            ? `Happy Hour · ${evaluation.appliedOffer.name}`
            : evaluation.appliedOffer.name
        );
      }
    }

    return {
      currency,
      basePrice,
      discountAmount,
      finalPrice,
      benefitLabel: labels.size > 0 ? Array.from(labels).join(" + ") : null,
      isCoupon: false,
      isHappyHour: hasHappyHour,
    };
  }, [resolvedSelectedLines, couponState, offers, now, selectedSlot]);

  const whatsappHref = useMemo(() => {
    if (resolvedSelectedLines.length === 0 || !pricingSummary) {
      return buildGeneralWhatsappUrl(whatsappPhone);
    }

    const first = resolvedSelectedLines[0].service;
    return buildBookingWhatsappUrl({
      phone: whatsappPhone,
      clientName,
      notes: clientNotes,
      serviceName: first.name,
      durationLabel: first.duration,
      services: resolvedSelectedLines.map((line) => ({
        name: line.service.name,
        durationLabel: line.service.duration,
        quantity: line.quantity,
      })),
      totalDurationMinutes,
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
    resolvedSelectedLines,
    totalDurationMinutes,
    pricingSummary,
    selectedSlot,
    whatsappPhone,
    couponState,
    clientName,
    clientNotes,
  ]);

  const headerRangeLabel = useMemo(
    () => formatCompactWeekRange(weekStartKey, weekEndKey),
    [weekStartKey, weekEndKey]
  );

  const canSubmit = Boolean(
    selectedSlot && (services.length === 0 || resolvedSelectedLines.length > 0)
  );

  return (
    <div className="an-booking-layout">
      {/* COLUMNA IZQUIERDA: Calendario limpio */}
      <section className="an-cal-card" aria-label="Agenda pública de disponibilidad">
        <header className="an-cal-card__header">
          <div className="an-cal-card__heading">
            <span className="an-cal-card__eyebrow">Agenda {siteName}</span>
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

            {/* Grilla de horarios disponibles del día seleccionado */}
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
                        slot.isHappyHour
                          ? `${slot.startLabel} hrs · Happy Hour disponible`
                          : `Seleccionar ${slot.startLabel} hrs`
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
              {hasHappyHourForSelection && (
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
              <div className="an-field__label-row">
                <span id="an-service-select-label" className="an-field__label">
                  Servicios
                </span>
                {totalSessionsCount > 0 && (
                  <span className="an-field__meta">
                    {totalSessionsCount}{" "}
                    {totalSessionsCount === 1 ? "sesión" : "sesiones"} ·{" "}
                    {totalDurationMinutes} min
                  </span>
                )}
              </div>

              <ServiceSelect
                services={services}
                offers={offers}
                now={now}
                selectedQuantities={selectedQuantities}
                onAddService={handleAddService}
                labelId="an-service-select-label"
              />

              {resolvedSelectedLines.length > 0 && (
                <ul className="an-selected-services" aria-label="Servicios seleccionados">
                  {resolvedSelectedLines.map(({ service, quantity }) => {
                    const badge = getServiceCardOfferBadge(service, offers, now);
                    const unitFinal =
                      badge && badge.kind === "automatic"
                        ? badge.finalPrice
                        : service.basePrice;
                    const lineBase = service.basePrice * quantity;
                    const lineFinal = unitFinal * quantity;

                    return (
                      <li key={service.id} className="an-selected-svc">
                        <div className="an-selected-svc__info">
                          <span className="an-selected-svc__name">
                            {service.name}
                          </span>
                          <span className="an-selected-svc__sub an-tabular">
                            {service.duration} ·{" "}
                            {badge && badge.kind === "automatic" ? (
                              <>
                                <span className="an-svc-select__price-old">
                                  {formatClpAmount(lineBase, service.currency)}
                                </span>{" "}
                                <strong>
                                  {formatClpAmount(lineFinal, service.currency)}
                                </strong>
                              </>
                            ) : (
                              <strong>
                                {formatClpAmount(lineFinal, service.currency)}
                              </strong>
                            )}
                          </span>
                          {badge && (
                            <span
                              className={`an-svc-select__option-badge an-svc-select__option-badge--${badge.kind}`}
                            >
                              {badge.kind === "happy_hour"
                                ? `Happy Hour · ${badge.scheduleLabel} · ${badge.discountLabel}`
                                : `${badge.offerName} · ${badge.discountLabel}`}
                            </span>
                          )}
                        </div>

                        <div className="an-selected-svc__controls">
                          <div className="an-qty-stepper" aria-label={`Cantidad de ${service.name}`}>
                            <button
                              type="button"
                              className="an-qty-stepper__btn"
                              aria-label={`Disminuir ${service.name}`}
                              onClick={() => handleChangeQuantity(service.id, -1)}
                            >
                              −
                            </button>
                            <span className="an-qty-stepper__val an-tabular">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              className="an-qty-stepper__btn"
                              aria-label={`Aumentar ${service.name}`}
                              disabled={quantity >= 10}
                              onClick={() => handleChangeQuantity(service.id, 1)}
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="an-selected-svc__remove"
                            aria-label={`Quitar ${service.name}`}
                            onClick={() => handleRemoveService(service.id)}
                          >
                            ×
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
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
          {resolvedSelectedLines.length > 0 && (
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
            {canSubmit && selectedSlot ? (
              <>
                <div className="an-selection-box__top">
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
                </div>

                {pricingSummary &&
                  pricingSummary.discountAmount > 0 &&
                  pricingSummary.benefitLabel && (
                    <div
                      className={`an-selection-box__benefit ${pricingSummary.isHappyHour ? "is-happy" : ""}`}
                    >
                      <span>{pricingSummary.benefitLabel}</span>
                      <strong className="an-tabular">
                        −
                        {formatClpAmount(
                          pricingSummary.discountAmount,
                          pricingSummary.currency
                        )}
                      </strong>
                    </div>
                  )}
              </>
            ) : (
              <p className="an-selection-box__placeholder">
                {services.length > 0 && resolvedSelectedLines.length === 0
                  ? "Agrega al menos un servicio y selecciona un horario disponible para continuar."
                  : "Selecciona un día y un horario disponible en el calendario para continuar."}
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
