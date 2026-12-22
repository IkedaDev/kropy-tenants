import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import type {
  AgendaServiceItem,
  PublicScheduleData,
  SelectedSlotInfo,
} from "../types";
import {
  fetchPublicWeekSchedule,
  getCachedWeekSchedule,
} from "../api/scheduleClient";
import { requestOfferQuote, type PublicQuoteResult } from "../api/quoteClient";
import { buildWeekSchedule } from "../utils/scheduleEngine";
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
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
  services?: AgendaServiceItem[];
  offers?: PublicActiveOffer[];
}

interface CouponState {
  status: "idle" | "loading" | "applied" | "rejected" | "fallback";
  code: string | null;
  message: string | null;
  quote: PublicQuoteResult["quote"];
}

const INITIAL_COUPON_STATE: CouponState = {
  status: "idle",
  code: null,
  message: null,
  quote: null,
};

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

  const [couponOpen, setCouponOpen] = useState<boolean>(false);
  const [couponInput, setCouponInput] = useState<string>("");
  const [couponState, setCouponState] = useState<CouponState>(INITIAL_COUPON_STATE);
  const [couponResetNotice, setCouponResetNotice] = useState<string | null>(null);
  const couponAbortRef = useRef<AbortController | null>(null);
  const summaryRef = useRef<HTMLElement | null>(null);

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

  const handleSelectSlot = useCallback(
    (slot: SelectedSlotInfo) => {
      setSelectedSlot(slot);
      setSelectedDateKey(slot.dateKey);
      clearCoupon();
      if (typeof window !== "undefined" && window.innerWidth <= 900) {
        summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    },
    [clearCoupon]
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

  const hasHappyHourForService = useMemo(() => {
    if (!selectedService) return false;
    return offers.some(
      (offer) =>
        isOfferCurrentlyValid(offer, now) &&
        hasOfferSchedule(offer) &&
        isOfferTargetingService(offer, selectedService)
    );
  }, [offers, selectedService, now]);

  // Evaluación 100% local en navegador de ofertas automáticas / Happy Hour para el servicio y horario elegidos
  const localOfferEval = useMemo(() => {
    if (!selectedService) return null;
    return evaluateServiceOffersAt(selectedService, offers, {
      now,
      scheduleAt: selectedSlot?.scheduleAtDate ?? null,
    });
  }, [selectedService, offers, now, selectedSlot]);

  // Resumen de precio efectivo (cupón validado en /api/offers/quote > oferta local > precio base)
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
  }, [selectedService, pricingSummary, selectedSlot, whatsappPhone, couponState]);

  const headerRangeLabel =
    model?.rangeLabel ?? formatWeekRangeLabel(weekStartKey, weekEndKey);

  return (
    <div className="an-booking-flow">
      {/* PASO 1: Selector de Servicio */}
      {services.length > 0 && (
        <section className="an-booking-step" aria-labelledby="step-service-heading">
          <div className="an-booking-step__head">
            <span className="an-booking-step__num" aria-hidden="true">1</span>
            <div>
              <h2 id="step-service-heading" className="an-booking-step__title">
                Elige tu masaje o terapia
              </h2>
              <p className="an-booking-step__desc">
                Selecciona el servicio para ver el valor estimado y sus horarios con beneficio.
              </p>
            </div>
          </div>

          <div
            className="an-service-picker"
            role="radiogroup"
            aria-label="Servicios disponibles"
          >
            {services.map((service) => {
              const isSelected = selectedService?.id === service.id;
              const badge = getServiceCardOfferBadge(service, offers, now);

              return (
                <button
                  key={service.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`an-service-option ${isSelected ? "is-selected" : ""}`}
                  onClick={() => handleSelectService(service.id)}
                >
                  <div className="an-service-option__top">
                    <span className="an-service-option__name">{service.name}</span>
                    <span className="an-service-option__duration">{service.duration}</span>
                  </div>

                  {badge && (
                    <div
                      className={`an-service-option__badge an-service-option__badge--${badge.kind}`}
                    >
                      {badge.kind === "happy_hour"
                        ? `Happy Hour · ${badge.scheduleLabel} · ${badge.discountLabel}`
                        : `${badge.offerName} · ${badge.discountLabel}`}
                    </div>
                  )}

                  <div className="an-service-option__pricing">
                    {badge && badge.kind === "automatic" ? (
                      <>
                        <span className="an-service-option__price-old">
                          {formatClpAmount(service.basePrice, service.currency)}
                        </span>
                        <span className="an-service-option__price-final">
                          {formatClpAmount(badge.finalPrice, service.currency)}
                        </span>
                      </>
                    ) : (
                      <span className="an-service-option__price-final">
                        {formatClpAmount(service.basePrice, service.currency)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* PASO 2: Calendario de Disponibilidad */}
      <section className="an-booking-step" aria-labelledby="step-schedule-heading">
        <div className="an-booking-step__head">
          <span className="an-booking-step__num" aria-hidden="true">
            {services.length > 0 ? "2" : "1"}
          </span>
          <div>
            <h2 id="step-schedule-heading" className="an-booking-step__title">
              Selecciona fecha y horario disponible
            </h2>
            <p className="an-booking-step__desc">
              {hasHappyHourForService
                ? "Los bloques destacados incluyen beneficio Happy Hour para el servicio elegido."
                : "Disponibilidad en tiempo real en horario de Chile (Temuco)."}
            </p>
          </div>
        </div>

        <section className="an-agenda" aria-label="Agenda pública de disponibilidad">
          <AgendaHeader
            rangeLabel={headerRangeLabel}
            canGoPrev={canGoPrev}
            isCurrentWeek={isCurrentWeek}
            loading={loading}
            hasHappyHourLegend={hasHappyHourForService}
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
                  <DesktopWeekGrid
                    model={model}
                    selectedService={selectedService}
                    offers={offers}
                    now={now}
                    selectedSlotId={selectedSlot?.id ?? null}
                    onSelectSlot={handleSelectSlot}
                  />
                  <MobileDayView
                    model={model}
                    selectedDateKey={selectedDateKey}
                    selectedService={selectedService}
                    offers={offers}
                    now={now}
                    selectedSlotId={selectedSlot?.id ?? null}
                    onSelectDate={setSelectedDateKey}
                    onSelectSlot={handleSelectSlot}
                  />
                </>
              )}
            </>
          )}
        </section>
      </section>

      {/* PASO 3: Resumen, Cupón opcional y CTA WhatsApp */}
      <section
        ref={summaryRef}
        className="an-booking-step an-booking-summary"
        aria-labelledby="step-summary-heading"
      >
        <div className="an-booking-step__head">
          <span className="an-booking-step__num" aria-hidden="true">
            {services.length > 0 ? "3" : "2"}
          </span>
          <div>
            <h2 id="step-summary-heading" className="an-booking-step__title">
              Resumen de tu reserva
            </h2>
            <p className="an-booking-step__desc">
              Revisa los detalles y envía tu solicitud directamente por WhatsApp.
            </p>
          </div>
        </div>

        <div className="an-summary-card">
          <div className="an-summary-card__details">
            <dl className="an-summary-list">
              <div className="an-summary-list__row">
                <dt>Servicio</dt>
                <dd>
                  {selectedService ? (
                    <>
                      <strong>{selectedService.name}</strong>
                      <span className="an-summary-list__meta">
                        {" "}· {selectedService.duration}
                      </span>
                    </>
                  ) : (
                    <span className="an-summary-list__muted">A coordinar por WhatsApp</span>
                  )}
                </dd>
              </div>

              <div className="an-summary-list__row">
                <dt>Fecha y hora</dt>
                <dd>
                  {selectedSlot ? (
                    <strong>
                      {selectedSlot.fullDateLabel} · {selectedSlot.startLabel} hrs
                    </strong>
                  ) : (
                    <span className="an-summary-list__muted">
                      Elige un bloque horario disponible arriba
                    </span>
                  )}
                </dd>
              </div>

              {pricingSummary && (
                <>
                  <div className="an-summary-list__row">
                    <dt>Valor normal</dt>
                    <dd className="an-tabular">
                      {formatClpAmount(
                        pricingSummary.basePrice,
                        pricingSummary.currency
                      )}
                    </dd>
                  </div>

                  {pricingSummary.discountAmount > 0 && pricingSummary.benefitLabel && (
                    <div className="an-summary-list__row an-summary-list__row--discount">
                      <dt>{pricingSummary.benefitLabel}</dt>
                      <dd className="an-tabular">
                        −
                        {formatClpAmount(
                          pricingSummary.discountAmount,
                          pricingSummary.currency
                        )}
                      </dd>
                    </div>
                  )}

                  <div className="an-summary-list__row an-summary-list__row--total">
                    <dt>Total estimado</dt>
                    <dd className="an-tabular">
                      {formatClpAmount(
                        pricingSummary.finalPrice,
                        pricingSummary.currency
                      )}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            {/* Cupón de descuento opcional */}
            {selectedService && (
              <div className="an-coupon-box">
                {!couponOpen && couponState.status !== "applied" ? (
                  <button
                    type="button"
                    className="an-coupon-box__toggle"
                    onClick={() => setCouponOpen(true)}
                  >
                    ¿Tienes un código de descuento?
                  </button>
                ) : (
                  <form className="an-coupon-box__form" onSubmit={handleApplyCoupon}>
                    <label htmlFor="an-coupon-input" className="an-coupon-box__label">
                      Código de descuento (opcional)
                    </label>
                    <div className="an-coupon-box__row">
                      <input
                        id="an-coupon-input"
                        type="text"
                        className="an-coupon-box__input"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Ej. BIENVENIDA15"
                        maxLength={40}
                        autoComplete="off"
                        disabled={couponState.status === "loading"}
                      />
                      <button
                        type="submit"
                        className="an-coupon-box__apply"
                        disabled={
                          couponState.status === "loading" || !couponInput.trim()
                        }
                      >
                        {couponState.status === "loading" ? "Validando…" : "Aplicar"}
                      </button>
                    </div>

                    {couponState.status === "applied" && couponState.code && (
                      <div className="an-coupon-box__feedback an-coupon-box__feedback--ok" role="status">
                        <span>
                          Código <strong>{couponState.code}</strong> aplicado correctamente.
                        </span>
                        <button
                          type="button"
                          className="an-coupon-box__remove"
                          onClick={handleRemoveCoupon}
                        >
                          Quitar
                        </button>
                      </div>
                    )}

                    {couponState.status === "rejected" && couponState.message && (
                      <p
                        className="an-coupon-box__feedback an-coupon-box__feedback--error"
                        role="alert"
                      >
                        {couponState.message}
                      </p>
                    )}

                    {couponState.status === "fallback" && couponState.message && (
                      <div
                        className="an-coupon-box__feedback an-coupon-box__feedback--info"
                        role="status"
                      >
                        <span>{couponState.message}</span>
                        <button
                          type="button"
                          className="an-coupon-box__remove"
                          onClick={handleRemoveCoupon}
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {couponResetNotice && (
                  <p className="an-coupon-box__notice" role="status">
                    {couponResetNotice}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="an-summary-card__action">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`an-wa-cta ${!selectedSlot && model?.hasAnyAvailableSlot ? "is-pending" : ""}`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 32 32"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M16 2C8.268 2 2 8.268 2 16c0 2.476.643 4.814 1.777 6.85L2.6 29.4l6.65-1.74C11.186 28.357 13.524 29 16 29c7.732 0 14-6.268 14-14S23.732 2 16 2zm0 24.5c-2.18 0-4.24-.567-6.04-1.556l-.433-.238-3.77.986.996-3.675-.24-.44C5.568 20.24 5 18.18 5 16c0-6.065 4.935-11 11-11s11 4.935 11 11-4.935 11-11 11z" />
              </svg>
              <span>
                {selectedSlot
                  ? "Reservar por WhatsApp"
                  : "Consultar disponibilidad por WhatsApp"}
              </span>
            </a>
            <p className="an-summary-card__footnote">
              {selectedSlot
                ? "Se abrirá WhatsApp con tu servicio, horario y valor listos para confirmar."
                : "Selecciona un bloque arriba para incluir fecha y hora exactas en tu mensaje."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AgendaCalendar;
