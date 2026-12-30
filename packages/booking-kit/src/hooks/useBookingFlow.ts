import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicActiveOffer } from '@ikedadev/sdk';
import {
  DEFAULT_BOOKING_LABELS,
  type AvailabilitySource,
  type BookingCalendarOption,
  type BookingCustomerInput,
  type BookingDraft,
  type BookingLabels,
  type BookingPricingSummary,
  type BookingServiceItem,
  type BookingSubmitAdapter,
  type BookingSubmitResult,
  type BookingWhatsAppMode,
  type CouponState,
  type DaySchedule,
  type DayTimeSlotPill,
  type PublicScheduleData,
  type SelectedServiceLine,
  type SelectedSlotInfo,
  type WeekScheduleModel,
} from '../core/types.js';
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  buildZonedSlotTimestamp,
  formatCompactWeekRange,
  getMondayOfWeekKey,
  getZonedDateParts,
  resolveTimezone,
} from '../core/timezone.js';
import { buildWeekSchedule } from '../core/scheduleEngine.js';
import {
  evaluateServiceOffersAt,
  hasOfferSchedule,
  isOfferCurrentlyValid,
  isOfferTargetingService,
} from '../core/offers.js';
import {
  requestOfferQuote,
  type PublicQuoteRequestPayload,
  type PublicQuoteResult,
} from '../core/quoteClient.js';

export type OfferQuoteEvaluator = (
  payload: PublicQuoteRequestPayload,
  signal?: AbortSignal,
) => Promise<PublicQuoteResult>;

interface SelectedServiceEntry {
  serviceId: string;
  quantity: number;
}

const INITIAL_COUPON_STATE: CouponState = {
  status: 'idle',
  code: null,
  message: null,
  quote: null,
};

const EMPTY_SERVICES: BookingServiceItem[] = [];
const EMPTY_OFFERS: PublicActiveOffer[] = [];
const EMPTY_CALENDARS: BookingCalendarOption[] = [];
/** Fecha determinista usada durante SSR/SSG y primer render de hidratación cuando no se inyecta `initialNow`. */
const SSR_FALLBACK_NOW = new Date(0);

export interface UseBookingFlowOptions {
  availabilitySource: AvailabilitySource;
  services?: BookingServiceItem[];
  offers?: PublicActiveOffer[];
  /** Endpoint POST para validar cupones (ej. `/api/offers/quote`). Si se omite (y no hay `quoteEvaluator`), el bloque de cupón se oculta. */
  offersQuoteUrl?: string;
  /** Evaluador local opcional de cupones (alternativa pura a `offersQuoteUrl` para modo demo o tests, 0 llamadas HTTP). */
  quoteEvaluator?: OfferQuoteEvaluator;
  /** Habilita evaluación de promociones y cupones. Default: `Boolean(offersQuoteUrl) || offers.length > 0` para promos locales; cupón requiere además `offersQuoteUrl`. */
  enableOffers?: boolean;
  /** Permite seleccionar múltiples servicios y cantidades. Cuando es `false`, seleccionar reemplaza el servicio actual con cantidad fija `1`. */
  allowMultipleServices?: boolean;
  /** Cantidad máxima por servicio cuando `allowMultipleServices` es `true`. Default: `10`. */
  maxQuantityPerService?: number;
  /** Zona horaria IANA por defecto. Default: `"America/Santiago"`. */
  defaultTimezone?: string;
  /** Locale para formato monetario/porcentajes. Default: `"es-CL"`. */
  locale?: string;
  /** Moneda por defecto si no hay servicios. Default: `"CLP"`. */
  currency?: string;
  /** ID de calendario activo (controlado; reactivo: al cambiar, recarga disponibilidad). */
  calendarId?: string;
  /** Lista opcional de calendarios públicos activos para selector multi-colaborador (oculto si `length <= 1`). */
  calendars?: BookingCalendarOption[];
  /** ID de calendario inicial cuando se utiliza `calendars` en modo no controlado. */
  initialCalendarId?: string;
  /** Modo de WhatsApp del tenant (`GENERAL` | `PER_CALENDAR`). Default: `'GENERAL'`. */
  whatsappMode?: BookingWhatsAppMode;
  /** ID de recurso/profesional activo (reactivo: al cambiar, recarga disponibilidad). */
  resourceId?: string;
  /** Servicio preseleccionado inicial. */
  initialServiceId?: string;
  /** Preselecciona automáticamente el primer servicio del catálogo cuando no hay `initialServiceId`. Default: `true`. */
  autoSelectFirstService?: boolean;
  /** Nombre del query param de URL para preseleccionar servicio (ej. `"service"`), o `false` para desactivar. Default: `"service"`. */
  readServiceFromUrlParam?: string | false;
  /** Valores iniciales del cliente. */
  initialCustomer?: Partial<BookingCustomerInput>;
  /** Metadatos adicionales propagados al `BookingDraft` (ej. sucursal, gift card, campos custom). */
  metadata?: Record<string, unknown>;
  /** Textos personalizables (merge parcial sobre `DEFAULT_BOOKING_LABELS`). */
  labels?: Partial<BookingLabels>;
  /** Adaptador de cierre (ej. `createWhatsAppSubmitAdapter`). */
  submitAdapter?: BookingSubmitAdapter;
  /** Callback directo al confirmar reserva (tiene precedencia o complementa a `submitAdapter`). */
  onSubmit?: (
    draft: BookingDraft,
  ) => void | BookingSubmitResult | Promise<void | BookingSubmitResult>;
  /** Intervalo de refresco del reloj en ms (0 para desactivar, útil en tests). Default: `60_000`. */
  clockRefreshMs?: number;
  /** Instante inicial inyectable para pruebas determinísticas. */
  initialNow?: Date;
  /** Implementación de fetch opcional para cotización de cupones. */
  quoteFetchImpl?: typeof globalThis.fetch;
}

export interface UseBookingFlowResult {
  now: Date;
  timezone: string;
  locale: string;
  labels: BookingLabels;
  calendars: BookingCalendarOption[];
  selectedCalendarId: string | undefined;
  activeCalendar: BookingCalendarOption | null;
  hasNoPublicCalendars: boolean;
  allowMultipleServices: boolean;
  maxQuantityPerService: number;
  offersEnabled: boolean;
  couponEnabled: boolean;
  weekStartKey: string;
  weekEndKey: string;
  headerRangeLabel: string;
  canGoPrev: boolean;
  isCurrentWeek: boolean;
  loading: boolean;
  error: string | null;
  submitError: string | null;
  submitting: boolean;
  model: WeekScheduleModel | null;
  activeDay: DaySchedule | null;
  activeDaySlots: DayTimeSlotPill[];
  selectedDateKey: string;
  selectedLines: SelectedServiceLine[];
  selectedQuantities: Record<string, number>;
  selectedServicesList: BookingServiceItem[];
  totalSessionsCount: number;
  totalDurationMinutes: number;
  selectedSlot: SelectedSlotInfo | null;
  customer: BookingCustomerInput;
  couponOpen: boolean;
  couponInput: string;
  couponState: CouponState;
  couponResetNotice: string | null;
  hasHappyHourForSelection: boolean;
  pricingSummary: BookingPricingSummary | null;
  canSubmit: boolean;
  draft: BookingDraft | null;
  submitHref: string | null;
  generalContactHref: string | null;
  goPrevWeek: () => void;
  goNextWeek: () => void;
  goToday: () => void;
  retry: () => void;
  selectCalendar: (calendarId: string) => void;
  selectDay: (dateKey: string) => void;
  selectSlot: (day: DaySchedule, pill: DayTimeSlotPill) => void;
  addService: (serviceId: string) => void;
  changeQuantity: (serviceId: string, delta: number) => void;
  removeService: (serviceId: string) => void;
  setCustomerField: <K extends keyof BookingCustomerInput>(
    field: K,
    value: BookingCustomerInput[K],
  ) => void;
  setCouponOpen: (open: boolean) => void;
  setCouponInput: (value: string) => void;
  applyCoupon: (codeOverride?: string) => Promise<void>;
  removeCoupon: () => void;
  clearSubmitError: () => void;
  submit: () => Promise<BookingSubmitResult | void>;
}

function buildDayTimeSlots(
  day: DaySchedule,
  timezone: string,
  selectedServices: BookingServiceItem[],
  offers: readonly PublicActiveOffer[],
  offersEnabled: boolean,
  now: Date,
  locale: string,
): DayTimeSlotPill[] {
  return day.availableSlots.map((slot) => {
    let isHappyHour = false;
    if (offersEnabled && selectedServices.length > 0 && offers.length > 0) {
      const ts = buildZonedSlotTimestamp(day.dateKey, slot.startMin, timezone);
      isHappyHour = selectedServices.some((svc) => {
        const evaluation = evaluateServiceOffersAt(svc, offers, {
          now,
          scheduleAt: ts.date,
          locale,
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

export function useBookingFlow(
  options: UseBookingFlowOptions,
): UseBookingFlowResult {
  const {
    availabilitySource,
    services = EMPTY_SERVICES,
    offers = EMPTY_OFFERS,
    offersQuoteUrl,
    quoteEvaluator,
    enableOffers,
    allowMultipleServices = true,
    maxQuantityPerService = 10,
    defaultTimezone = DEFAULT_TIMEZONE,
    locale = 'es-CL',
    currency = 'CLP',
    calendarId,
    calendars: rawCalendars,
    initialCalendarId,
    resourceId,
    initialServiceId,
    autoSelectFirstService = true,
    readServiceFromUrlParam = 'service',
    initialCustomer,
    metadata,
    labels: customLabels,
    submitAdapter,
    onSubmit,
    clockRefreshMs = 60_000,
    initialNow,
    quoteFetchImpl,
  } = options;

  const calendars = rawCalendars ?? EMPTY_CALENDARS;
  const hasExplicitEmptyCalendars =
    Array.isArray(rawCalendars) && rawCalendars.length === 0 && !calendarId;

  const [internalCalendarId, setInternalCalendarId] = useState<string | undefined>(
    () => {
      if (calendarId) return calendarId;
      if (calendars.length === 0) return undefined;
      if (initialCalendarId) {
        const match = calendars.find(
          (c) => c.id.toLowerCase() === initialCalendarId.toLowerCase(),
        );
        if (match) return match.id;
      }
      return calendars[0]?.id;
    },
  );

  // Sync internalCalendarId if `calendars` list changes and current selection is no longer present
  useEffect(() => {
    if (calendarId || calendars.length === 0) return;
    setInternalCalendarId((prev) => {
      if (prev && calendars.some((c) => c.id === prev)) return prev;
      return calendars[0]?.id;
    });
  }, [calendarId, calendars]);

  const activeCalendarId = calendarId ?? internalCalendarId;
  const activeCalendar = useMemo<BookingCalendarOption | null>(() => {
    if (calendars.length === 0) return null;
    if (activeCalendarId) {
      return (
        calendars.find((c) => c.id === activeCalendarId) ?? calendars[0] ?? null
      );
    }
    return calendars[0] ?? null;
  }, [calendars, activeCalendarId]);

  const safeDefaultTz = resolveTimezone(
    activeCalendar?.timezone ?? defaultTimezone,
  );
  const offersEnabled = enableOffers !== false;
  const couponEnabled = Boolean(
    offersEnabled && (quoteEvaluator || offersQuoteUrl?.trim()),
  );
  const effectiveOffers = offersEnabled ? offers : EMPTY_OFFERS;

  const labels = useMemo<BookingLabels>(
    () => ({ ...DEFAULT_BOOKING_LABELS, ...customLabels }),
    [customLabels],
  );

  const [hydratedNow, setHydratedNow] = useState<Date | null>(
    () => initialNow ?? null,
  );
  const isClockReady = hydratedNow !== null;
  const now = hydratedNow ?? SSR_FALLBACK_NOW;
  const [timezone, setTimezone] = useState<string>(safeDefaultTz);

  const [selectedItems, setSelectedItems] = useState<SelectedServiceEntry[]>(
    () => {
      if (services.length === 0) return [];
      if (initialServiceId) {
        const found = services.find(
          (s) => s.id.toLowerCase() === initialServiceId.toLowerCase(),
        );
        if (found) return [{ serviceId: found.id, quantity: 1 }];
      }
      if (!autoSelectFirstService) return [];
      const firstService = services[0];
      return firstService ? [{ serviceId: firstService.id, quantity: 1 }] : [];
    },
  );

  const [selectedSlot, setSelectedSlot] = useState<SelectedSlotInfo | null>(
    null,
  );
  const [customer, setCustomer] = useState<BookingCustomerInput>(() => ({
    name: initialCustomer?.name ?? '',
    phone: initialCustomer?.phone ?? '',
    email: initialCustomer?.email ?? '',
    taxId: initialCustomer?.taxId ?? '',
    notes: initialCustomer?.notes ?? '',
  }));

  // Sincroniza `initialCustomer` cuando llega de forma asíncrona (ej. sesión en página SSG)
  // sin sobrescribir campos que el visitante ya haya editado.
  useEffect(() => {
    if (!initialCustomer) return;
    setCustomer((prev) => {
      const nextName = prev.name || initialCustomer.name || '';
      const nextPhone = prev.phone || initialCustomer.phone || '';
      const nextEmail = prev.email || initialCustomer.email || '';
      const nextTaxId = prev.taxId || initialCustomer.taxId || '';
      const nextNotes = prev.notes || initialCustomer.notes || '';
      if (
        nextName === prev.name &&
        nextPhone === prev.phone &&
        nextEmail === prev.email &&
        nextTaxId === prev.taxId &&
        nextNotes === prev.notes
      ) {
        return prev;
      }
      return {
        name: nextName,
        phone: nextPhone,
        email: nextEmail,
        taxId: nextTaxId,
        notes: nextNotes,
      };
    });
  }, [
    initialCustomer?.name,
    initialCustomer?.phone,
    initialCustomer?.email,
    initialCustomer?.taxId,
    initialCustomer?.notes,
  ]);

  const [couponOpen, setCouponOpen] = useState<boolean>(false);
  const [couponInput, setCouponInput] = useState<string>('');
  const [couponState, setCouponState] =
    useState<CouponState>(INITIAL_COUPON_STATE);
  const [couponResetNotice, setCouponResetNotice] = useState<string | null>(
    null,
  );
  const couponAbortRef = useRef<AbortController | null>(null);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Preselección de servicio desde query param (ej. ?service=<id>)
  useEffect(() => {
    if (
      readServiceFromUrlParam === false ||
      typeof window === 'undefined' ||
      services.length === 0
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get(readServiceFromUrlParam)?.trim();
    if (!requestedId) return;
    const match = services.find(
      (s) => s.id.toLowerCase() === requestedId.toLowerCase(),
    );
    if (match) {
      setSelectedItems([{ serviceId: match.id, quantity: 1 }]);
    }
  }, [services, readServiceFromUrlParam]);

  // Si `allowMultipleServices` cambia a `false`, normalizar a máximo 1 servicio con cantidad 1
  useEffect(() => {
    if (!allowMultipleServices) {
      setSelectedItems((prev) => {
        const first = prev[0];
        if (!first) return prev;
        if (prev.length === 1 && first.quantity === 1) return prev;
        return [{ serviceId: first.serviceId, quantity: 1 }];
      });
    }
  }, [allowMultipleServices]);

  // Si se desactivan ofertas/cupones dinámicamente, limpiar estado de cupón
  useEffect(() => {
    if (!couponEnabled) {
      couponAbortRef.current?.abort();
      couponAbortRef.current = null;
      setCouponOpen(false);
      setCouponInput('');
      setCouponResetNotice(null);
      setCouponState(INITIAL_COUPON_STATE);
    }
  }, [couponEnabled]);

  const serviceById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services],
  );

  const selectedLines = useMemo<SelectedServiceLine[]>(() => {
    return selectedItems
      .map((entry) => {
        const service = serviceById.get(entry.serviceId);
        if (!service || entry.quantity <= 0) return null;
        return {
          service,
          quantity: allowMultipleServices ? entry.quantity : 1,
        };
      })
      .filter((line): line is SelectedServiceLine => line !== null);
  }, [selectedItems, serviceById, allowMultipleServices]);

  const selectedQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of selectedLines) {
      map[line.service.id] = line.quantity;
    }
    return map;
  }, [selectedLines]);

  const selectedServicesList = useMemo(
    () => selectedLines.map((l) => l.service),
    [selectedLines],
  );

  const totalSessionsCount = useMemo(
    () => selectedLines.reduce((acc, l) => acc + l.quantity, 0),
    [selectedLines],
  );

  const totalDurationMinutes = useMemo(
    () =>
      selectedLines.reduce(
        (acc, l) => acc + l.service.durationMinutes * l.quantity,
        0,
      ),
    [selectedLines],
  );

  const todayParts = useMemo(
    () => getZonedDateParts(now, timezone),
    [now, timezone],
  );
  const currentWeekMondayKey = useMemo(
    () => getMondayOfWeekKey(todayParts.dateKey),
    [todayParts.dateKey],
  );

  const [weekStartKey, setWeekStartKey] = useState<string>(() =>
    initialNow
      ? getMondayOfWeekKey(getZonedDateParts(initialNow, safeDefaultTz).dateKey)
      : '',
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    initialNow ? getZonedDateParts(initialNow, safeDefaultTz).dateKey : '',
  );

  // Inicializar reloj y semana actual únicamente en cliente cuando no se inyecta `initialNow`
  // para garantizar markup idéntico entre SSR/SSG e hidratación inicial (evita React #418).
  useEffect(() => {
    if (hydratedNow !== null) return;
    const clientNow = new Date();
    const parts = getZonedDateParts(clientNow, safeDefaultTz);
    setHydratedNow(clientNow);
    setWeekStartKey((prev) => prev || getMondayOfWeekKey(parts.dateKey));
    setSelectedDateKey((prev) => prev || parts.dateKey);
  }, [hydratedNow, safeDefaultTz]);

  const weekEndKey = useMemo(
    () => (weekStartKey ? addDaysToDateKey(weekStartKey, 6) : ''),
    [weekStartKey],
  );

  const [scheduleData, setScheduleData] = useState<PublicScheduleData | null>(
    () =>
      hasExplicitEmptyCalendars || !weekStartKey
        ? null
        : (availabilitySource.getCachedWeek?.({
            from: weekStartKey,
            to: addDaysToDateKey(weekStartKey, 6),
            calendarId: activeCalendarId,
            resourceId,
          }) ?? null),
  );
  const [loading, setLoading] = useState<boolean>(
    !hasExplicitEmptyCalendars && (!weekStartKey || !scheduleData),
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  // Refresco periódico del reloj para marcar horas pasadas en tiempo real
  useEffect(() => {
    if (clockRefreshMs <= 0 || typeof window === 'undefined') return;
    const timer = window.setInterval(() => {
      setHydratedNow(new Date());
    }, clockRefreshMs);
    return () => window.clearInterval(timer);
  }, [clockRefreshMs]);

  // Al cambiar `activeCalendarId` o `resourceId`, limpiar selección de slot y error de envío
  const prevScopeRef = useRef<{ calendarId?: string; resourceId?: string }>({
    calendarId: activeCalendarId,
    resourceId,
  });
  useEffect(() => {
    const prev = prevScopeRef.current;
    if (prev.calendarId !== activeCalendarId || prev.resourceId !== resourceId) {
      prevScopeRef.current = { calendarId: activeCalendarId, resourceId };
      setSelectedSlot(null);
      setSubmitError(null);
    }
  }, [activeCalendarId, resourceId]);

  // Carga reactiva de disponibilidad semanal con AbortController
  useEffect(() => {
    if (hasExplicitEmptyCalendars) {
      setScheduleData(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (!weekStartKey || !weekEndKey) {
      setLoading(true);
      return;
    }

    const controller = new AbortController();
    const forceRefresh = reloadToken > 0;
    const cached = !forceRefresh
      ? availabilitySource.getCachedWeek?.({
          from: weekStartKey,
          to: weekEndKey,
          calendarId: activeCalendarId,
          resourceId,
        })
      : undefined;

    if (cached) {
      setScheduleData(cached);
      setTimezone(resolveTimezone(cached.timezone || safeDefaultTz));
      setError(null);
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError(null);

    availabilitySource
      .fetchWeek({
        from: weekStartKey,
        to: weekEndKey,
        calendarId: activeCalendarId,
        resourceId,
        signal: controller.signal,
        forceRefresh,
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setScheduleData(data);
        setTimezone(resolveTimezone(data.timezone || safeDefaultTz));
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const isConnectionError =
          err instanceof TypeError ||
          (err instanceof Error &&
            'kind' in err &&
            ((err as { kind?: unknown }).kind === 'network' ||
              (err as { kind?: unknown }).kind === 'unconfigured'));
        const message = isConnectionError
          ? labels.errorConnectionMessage
          : err instanceof Error && err.message
            ? labels.errorGenericMessage
            : labels.errorConnectionMessage;
        setError(message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [
    availabilitySource,
    hasExplicitEmptyCalendars,
    weekStartKey,
    weekEndKey,
    activeCalendarId,
    resourceId,
    reloadToken,
    safeDefaultTz,
    labels.errorGenericMessage,
    labels.errorConnectionMessage,
  ]);

  const model = useMemo(() => {
    if (!scheduleData || !weekStartKey || !isClockReady) return null;
    return buildWeekSchedule({
      weekStartKey,
      schedule: scheduleData,
      now,
    });
  }, [weekStartKey, scheduleData, isClockReady, now]);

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
    const fallbackDay = firstAvailable ?? todayInWeek ?? model.days[0];
    if (fallbackDay) {
      setSelectedDateKey(fallbackDay.dateKey);
    }
  }, [model, selectedDateKey]);

  const activeDay = useMemo(() => {
    if (!model) return null;
    return (
      model.days.find((d) => d.dateKey === selectedDateKey) ??
      model.days[0] ??
      null
    );
  }, [model, selectedDateKey]);

  const activeDaySlots = useMemo(() => {
    if (!activeDay || !model) return [];
    return buildDayTimeSlots(
      activeDay,
      model.timezone,
      selectedServicesList,
      effectiveOffers,
      offersEnabled,
      now,
      locale,
    );
  }, [
    activeDay,
    model,
    selectedServicesList,
    effectiveOffers,
    offersEnabled,
    now,
    locale,
  ]);

  const clearCoupon = useCallback(
    (notice?: string) => {
      couponAbortRef.current?.abort();
      couponAbortRef.current = null;
      setCouponState((prev) => {
        if (prev.status === 'applied' || prev.status === 'fallback') {
          setCouponResetNotice(notice ?? labels.couponResetNotice);
        } else {
          setCouponResetNotice(null);
        }
        return INITIAL_COUPON_STATE;
      });
    },
    [labels.couponResetNotice],
  );

  const addService = useCallback(
    (serviceId: string) => {
      setSubmitError(null);
      if (!allowMultipleServices) {
        setSelectedItems([{ serviceId, quantity: 1 }]);
        clearCoupon();
        return;
      }

      setSelectedItems((prev) => {
        const existing = prev.find((item) => item.serviceId === serviceId);
        if (existing) {
          return prev.map((item) =>
            item.serviceId === serviceId
              ? {
                  ...item,
                  quantity: Math.min(maxQuantityPerService, item.quantity + 1),
                }
              : item,
          );
        }
        return [...prev, { serviceId, quantity: 1 }];
      });
      clearCoupon();
    },
    [allowMultipleServices, maxQuantityPerService, clearCoupon],
  );

  const changeQuantity = useCallback(
    (serviceId: string, delta: number) => {
      if (!allowMultipleServices) return;
      setSubmitError(null);
      setSelectedItems((prev) =>
        prev
          .map((item) =>
            item.serviceId === serviceId
              ? {
                  ...item,
                  quantity: Math.min(
                    maxQuantityPerService,
                    item.quantity + delta,
                  ),
                }
              : item,
          )
          .filter((item) => item.quantity > 0),
      );
      clearCoupon();
    },
    [allowMultipleServices, maxQuantityPerService, clearCoupon],
  );

  const removeService = useCallback(
    (serviceId: string) => {
      if (!allowMultipleServices) return;
      setSubmitError(null);
      setSelectedItems((prev) =>
        prev.filter((item) => item.serviceId !== serviceId),
      );
      clearCoupon();
    },
    [allowMultipleServices, clearCoupon],
  );

  const selectDay = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
  }, []);

  const selectSlot = useCallback(
    (day: DaySchedule, pill: DayTimeSlotPill) => {
      if (!pill.available || !model) return;
      const ts = buildZonedSlotTimestamp(
        day.dateKey,
        pill.startMin,
        model.timezone,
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
        timezone: model.timezone,
      });
      setSelectedDateKey(day.dateKey);
      setSubmitError(null);
      clearCoupon();
    },
    [model, clearCoupon],
  );

  const setCustomerField = useCallback(
    <K extends keyof BookingCustomerInput>(
      field: K,
      value: BookingCustomerInput[K],
    ) => {
      setSubmitError(null);
      setCustomer((prev) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const canGoPrev = Boolean(
    isClockReady && weekStartKey && weekStartKey > currentWeekMondayKey,
  );
  const isCurrentWeek =
    !isClockReady || !weekStartKey || weekStartKey === currentWeekMondayKey;

  const goPrevWeek = useCallback(() => {
    if (!canGoPrev) return;
    setReloadToken(0);
    setWeekStartKey((prev) => {
      const candidate = addDaysToDateKey(prev, -7);
      return candidate < currentWeekMondayKey ? currentWeekMondayKey : candidate;
    });
  }, [canGoPrev, currentWeekMondayKey]);

  const goNextWeek = useCallback(() => {
    if (!weekStartKey) return;
    setReloadToken(0);
    setWeekStartKey((prev) => addDaysToDateKey(prev, 7));
  }, [weekStartKey]);

  const goToday = useCallback(() => {
    if (!isClockReady) return;
    setReloadToken(0);
    setWeekStartKey(currentWeekMondayKey);
    setSelectedDateKey(todayParts.dateKey);
  }, [isClockReady, currentWeekMondayKey, todayParts.dateKey]);

  const retry = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  const selectCalendar = useCallback(
    (nextCalendarId: string) => {
      if (calendarId) return; // Controlled mode
      const match = calendars.find((c) => c.id === nextCalendarId);
      if (!match || match.id === internalCalendarId) return;
      setReloadToken(0);
      setSelectedSlot(null);
      setSubmitError(null);
      if (match.timezone) {
        setTimezone(resolveTimezone(match.timezone));
      }
      setInternalCalendarId(match.id);
    },
    [calendarId, calendars, internalCalendarId],
  );

  const applyCoupon = useCallback(
    async (codeOverride?: string) => {
      if (
        !couponEnabled ||
        (!quoteEvaluator && !offersQuoteUrl) ||
        selectedLines.length === 0 ||
        couponState.status === 'loading'
      ) {
        return;
      }

      const normalizedCode = (codeOverride ?? couponInput).trim().toUpperCase();
      if (!normalizedCode) {
        setCouponState({
          status: 'rejected',
          code: null,
          message: labels.couponEmptyError,
          quote: null,
        });
        return;
      }

      couponAbortRef.current?.abort();
      const controller = new AbortController();
      couponAbortRef.current = controller;

      setCouponResetNotice(null);
      setSubmitError(null);
      setCouponState({
        status: 'loading',
        code: normalizedCode,
        message: null,
        quote: null,
      });

      try {
        const quotePayload: PublicQuoteRequestPayload = {
          lines: selectedLines.map((line) => ({
            item_id: line.service.id,
            ...(line.service.variantId
              ? { variant_id: line.service.variantId }
              : {}),
            quantity: line.quantity,
          })),
          schedule_at: selectedSlot?.scheduleAtIso ?? null,
          coupon_code: normalizedCode,
        };

        const result = quoteEvaluator
          ? await quoteEvaluator(quotePayload, controller.signal)
          : await requestOfferQuote(quotePayload, {
              endpointUrl: offersQuoteUrl!,
              signal: controller.signal,
              fallbackMessage: labels.couponNetworkFallback,
              fetchImpl: quoteFetchImpl,
            });

        if (controller.signal.aborted) return;

        if (result.mode === 'fallback') {
          setCouponState({
            status: 'fallback',
            code: normalizedCode,
            message: result.message || labels.couponNetworkFallback,
            quote: null,
          });
          return;
        }

        if (result.coupon_applied && result.quote) {
          const q = result.quote;
          const offerLabels = q.applied_offers
            .map((o) => (o.code ? `${o.name} (${o.code})` : o.name))
            .join(' + ');
          const primaryOffer =
            q.applied_offers.find((o) => o.offer_type === 'COUPON') ??
            q.applied_offers[0] ??
            null;

          setCouponState({
            status: 'applied',
            code: result.coupon_code ?? normalizedCode,
            message:
              result.message ||
              `${labels.couponAppliedPrefix} ${normalizedCode} ${labels.couponAppliedSuffix}`,
            quote: {
              currency: q.currency || selectedLines[0]?.service.currency || currency,
              subtotal: q.subtotal,
              discountTotal: q.discount_total,
              finalTotal: q.final_total,
              benefitLabel: offerLabels || `Cupón ${normalizedCode}`,
              appliedOfferId: primaryOffer?.offer_id ?? null,
            },
          });
          return;
        }

        setCouponState({
          status: 'rejected',
          code: null,
          message: result.message || labels.couponRejectedFallback,
          quote: null,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setCouponState({
          status: 'fallback',
          code: normalizedCode,
          message: labels.couponNetworkFallback,
          quote: null,
        });
      }
    },
    [
      couponEnabled,
      offersQuoteUrl,
      quoteEvaluator,
      selectedLines,
      couponState.status,
      couponInput,
      selectedSlot,
      labels,
      currency,
      quoteFetchImpl,
    ],
  );

  const removeCoupon = useCallback(() => {
    couponAbortRef.current?.abort();
    couponAbortRef.current = null;
    setCouponInput('');
    setCouponResetNotice(null);
    setCouponState(INITIAL_COUPON_STATE);
  }, []);

  const hasHappyHourForSelection = useMemo(() => {
    if (!isClockReady || !offersEnabled || selectedServicesList.length === 0) {
      return false;
    }
    return selectedServicesList.some((svc) =>
      effectiveOffers.some(
        (offer) =>
          isOfferCurrentlyValid(offer, now) &&
          hasOfferSchedule(offer) &&
          isOfferTargetingService(offer, svc),
      ),
    );
  }, [isClockReady, offersEnabled, effectiveOffers, selectedServicesList, now]);

  const pricingSummary = useMemo<BookingPricingSummary | null>(() => {
    if (selectedLines.length === 0) return null;

    if (couponEnabled && couponState.status === 'applied' && couponState.quote) {
      const q = couponState.quote;
      return {
        currency: q.currency,
        basePrice: q.subtotal,
        discountAmount: q.discountTotal,
        finalPrice: q.finalTotal,
        benefitLabel: q.benefitLabel,
        appliedOfferId: q.appliedOfferId,
        isCoupon: true,
        isHappyHour: false,
      };
    }

    const activeCurrency = selectedLines[0]?.service.currency || currency;
    let basePrice = 0;
    let discountAmount = 0;
    let finalPrice = 0;
    let hasHappyHour = false;
    let firstAppliedOfferId: string | null = null;
    const benefitLabels = new Set<string>();

    for (const line of selectedLines) {
      if (!offersEnabled || effectiveOffers.length === 0) {
        const lineTotal = line.service.basePrice * line.quantity;
        basePrice += lineTotal;
        finalPrice += lineTotal;
        continue;
      }

      const evaluation = evaluateServiceOffersAt(line.service, effectiveOffers, {
        now,
        scheduleAt: selectedSlot?.scheduleAtDate ?? null,
        locale,
      });
      basePrice += evaluation.basePrice * line.quantity;
      discountAmount += evaluation.discountAmount * line.quantity;
      finalPrice += evaluation.finalPrice * line.quantity;

      if (evaluation.discountAmount > 0 && evaluation.appliedOffer) {
        if (!firstAppliedOfferId) {
          firstAppliedOfferId = evaluation.appliedOffer.id;
        }
        if (evaluation.isHappyHour) hasHappyHour = true;
        benefitLabels.add(
          evaluation.isHappyHour
            ? `${labels.happyHourLabel} · ${evaluation.appliedOffer.name}`
            : evaluation.appliedOffer.name,
        );
      }
    }

    return {
      currency: activeCurrency,
      basePrice,
      discountAmount,
      finalPrice,
      benefitLabel:
        benefitLabels.size > 0 ? Array.from(benefitLabels).join(' + ') : null,
      appliedOfferId: firstAppliedOfferId,
      isCoupon: false,
      isHappyHour: hasHappyHour,
    };
  }, [
    selectedLines,
    couponEnabled,
    couponState,
    offersEnabled,
    effectiveOffers,
    currency,
    now,
    selectedSlot,
    locale,
    labels.happyHourLabel,
  ]);

  const canSubmit = Boolean(
    selectedSlot && (services.length === 0 || selectedLines.length > 0),
  );

  const draft = useMemo<BookingDraft | null>(() => {
    if (!canSubmit || !selectedSlot) return null;

    const activeCurrency = pricingSummary?.currency ?? currency;

    return {
      ...(activeCalendarId ? { calendarId: activeCalendarId } : {}),
      ...(calendars.length > 1 && activeCalendar
        ? { calendarLabel: activeCalendar.label }
        : {}),
      ...(activeCalendar && activeCalendar.contactPhone !== undefined
        ? { calendarContactPhone: activeCalendar.contactPhone }
        : {}),
      ...(resourceId ? { resourceId } : {}),
      slot: {
        id: selectedSlot.id,
        dateKey: selectedSlot.dateKey,
        fullDateLabel: selectedSlot.fullDateLabel,
        startMin: selectedSlot.startMin,
        endMin: selectedSlot.endMin,
        startLabel: selectedSlot.startLabel,
        endLabel: selectedSlot.endLabel,
        scheduleAt: selectedSlot.scheduleAtIso,
        timezone: selectedSlot.timezone,
      },
      items: selectedLines.map((line) => ({
        id: line.service.id,
        name: line.service.name,
        ...(line.service.variantId !== undefined
          ? { variantId: line.service.variantId }
          : {}),
        ...(line.service.categoryId !== undefined
          ? { categoryId: line.service.categoryId }
          : {}),
        quantity: line.quantity,
        durationMinutes: line.service.durationMinutes,
        durationLabel: line.service.duration,
        unitPrice: line.service.basePrice,
        currency: line.service.currency || activeCurrency,
      })),
      totalDurationMinutes,
      pricing: {
        currency: activeCurrency,
        subtotal: pricingSummary?.basePrice ?? 0,
        discountTotal: pricingSummary?.discountAmount ?? 0,
        total: pricingSummary?.finalPrice ?? 0,
        couponCode: couponEnabled ? couponState.code : null,
        couponFallbackPending: couponEnabled && couponState.status === 'fallback',
        appliedOfferId: pricingSummary?.appliedOfferId ?? null,
        benefitLabel: pricingSummary?.benefitLabel ?? null,
      },
      customer: {
        name: customer.name.trim(),
        ...(customer.phone?.trim() ? { phone: customer.phone.trim() } : {}),
        ...(customer.email?.trim() ? { email: customer.email.trim() } : {}),
        ...(customer.taxId?.trim() ? { taxId: customer.taxId.trim() } : {}),
        ...(customer.notes?.trim() ? { notes: customer.notes.trim() } : {}),
      },
      ...(metadata ? { metadata } : {}),
    };
  }, [
    canSubmit,
    selectedSlot,
    activeCalendarId,
    activeCalendar,
    calendars.length,
    resourceId,
    selectedLines,
    totalDurationMinutes,
    pricingSummary,
    currency,
    couponEnabled,
    couponState.code,
    couponState.status,
    customer,
    metadata,
  ]);

  const submitHref = useMemo(() => {
    if (!draft || onSubmit) return null;
    return submitAdapter?.getHref?.(draft) ?? null;
  }, [draft, onSubmit, submitAdapter]);

  const generalContactHref = useMemo(
    () => submitAdapter?.getGeneralContactHref?.() ?? null,
    [submitAdapter],
  );

  const clearSubmitError = useCallback(() => {
    setSubmitError(null);
  }, []);

  const submit = useCallback(async (): Promise<BookingSubmitResult | void> => {
    if (!draft || submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const handler = onSubmit ?? submitAdapter?.submit.bind(submitAdapter);
      if (!handler) {
        setSubmitting(false);
        return;
      }

      const result = await handler(draft);
      if (result && result.ok === false) {
        setSubmitError(
          result.message || 'No fue posible completar tu solicitud. Intenta nuevamente.',
        );
      }
      return result;
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'No fue posible completar tu solicitud. Intenta nuevamente.';
      setSubmitError(message);
      return { ok: false, message };
    } finally {
      setSubmitting(false);
    }
  }, [draft, submitting, onSubmit, submitAdapter]);

  const headerRangeLabel = useMemo(
    () =>
      weekStartKey && weekEndKey
        ? formatCompactWeekRange(weekStartKey, weekEndKey)
        : '',
    [weekStartKey, weekEndKey],
  );

  // Limpiar peticiones de cupón pendientes al desmontar
  useEffect(() => {
    return () => {
      couponAbortRef.current?.abort();
    };
  }, []);

  return {
    now,
    timezone,
    locale,
    labels,
    calendars,
    selectedCalendarId: activeCalendarId,
    activeCalendar,
    hasNoPublicCalendars: hasExplicitEmptyCalendars,
    allowMultipleServices,
    maxQuantityPerService,
    offersEnabled,
    couponEnabled,
    weekStartKey,
    weekEndKey,
    headerRangeLabel,
    canGoPrev,
    isCurrentWeek,
    loading,
    error,
    submitError,
    submitting,
    model,
    activeDay,
    activeDaySlots,
    selectedDateKey,
    selectedLines,
    selectedQuantities,
    selectedServicesList,
    totalSessionsCount,
    totalDurationMinutes,
    selectedSlot,
    customer,
    couponOpen,
    couponInput,
    couponState,
    couponResetNotice,
    hasHappyHourForSelection,
    pricingSummary,
    canSubmit,
    draft,
    submitHref,
    generalContactHref,
    goPrevWeek,
    goNextWeek,
    goToday,
    retry,
    selectCalendar,
    selectDay,
    selectSlot,
    addService,
    changeQuantity,
    removeService,
    setCustomerField,
    setCouponOpen,
    setCouponInput,
    applyCoupon,
    removeCoupon,
    clearSubmitError,
    submit,
  };
}
