import type { PublicActiveOffer } from '@ikedadev/sdk';

export type WeekdayKey = '0' | '1' | '2' | '3' | '4' | '5' | '6';

export interface TimeRange {
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export type WorkingHoursMap = Partial<Record<WeekdayKey | string, TimeRange[]>>;

export interface BusyBlockInput {
  /** Fecha YYYY-MM-DD (opcional si start/end son timestamps ISO completos). */
  date?: string;
  /** Hora "HH:mm" o timestamp ISO-8601 con zona horaria. */
  start: string;
  /** Hora "HH:mm" o timestamp ISO-8601 con zona horaria. */
  end: string;
}

export interface PublicScheduleData {
  timezone: string;
  slotIntervalMinutes?: number;
  workingHours: WorkingHoursMap;
  busyBlocks: BusyBlockInput[];
}

export interface MinuteRange {
  startMin: number;
  endMin: number;
}

export type SegmentKind = 'available' | 'busy' | 'closed' | 'break' | 'past';

export interface VisualSegment {
  id: string;
  kind: SegmentKind;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  isPast: boolean;
}

export interface AvailableSlot {
  id: string;
  dateKey: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
}

export interface DaySchedule {
  dateKey: string;
  weekday: number;
  dayNumber: number;
  shortName: string;
  longName: string;
  fullDateLabel: string;
  isToday: boolean;
  isPastDay: boolean;
  isClosedDay: boolean;
  hasAvailableSlots: boolean;
  availableCount: number;
  segments: VisualSegment[];
  availableSlots: AvailableSlot[];
}

export interface BookingServiceItem {
  id: string;
  name: string;
  duration: string;
  durationMinutes: number;
  description?: string;
  price?: string;
  basePrice: number;
  currency: string;
  variantId?: string | null;
  categoryId?: string | null;
  imageUrl?: string;
}

export interface SelectedServiceLine {
  service: BookingServiceItem;
  quantity: number;
}

export interface SelectedSlotInfo {
  id: string;
  dateKey: string;
  fullDateLabel: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  scheduleAtIso: string;
  scheduleAtDate: Date;
  timezone: string;
}

export interface DayTimeSlotPill {
  id: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  available: boolean;
  isHappyHour: boolean;
}

export interface WeekScheduleModel {
  timezone: string;
  slotIntervalMinutes: number;
  weekStartKey: string;
  weekEndKey: string;
  rangeLabel: string;
  rangeStartMin: number;
  rangeEndMin: number;
  hourMarks: number[];
  nowDateKey: string;
  nowMinutes: number;
  days: DaySchedule[];
  hasAnyAvailableSlot: boolean;
  allDaysClosed: boolean;
}

export interface AvailabilityQuery {
  from: string;
  to: string;
  calendarId?: string;
  resourceId?: string;
  signal?: AbortSignal;
  forceRefresh?: boolean;
}

export interface AvailabilitySource {
  fetchWeek(query: AvailabilityQuery): Promise<PublicScheduleData>;
  getCachedWeek?(
    query: Omit<AvailabilityQuery, 'signal' | 'forceRefresh'>,
  ): PublicScheduleData | undefined;
  clearCache?(): void;
}

export interface BookingCustomerInput {
  name: string;
  phone?: string;
  email?: string;
  taxId?: string;
  notes?: string;
}

export interface BookingDraftItem {
  id: string;
  name: string;
  variantId?: string | null;
  categoryId?: string | null;
  quantity: number;
  durationMinutes: number;
  durationLabel?: string;
  unitPrice: number;
  currency: string;
}

export type BookingWhatsAppMode = 'GENERAL' | 'PER_CALENDAR';

export interface BookingCalendarOption {
  id: string;
  /** Visible collaborator or calendar label (`public_label || name`). */
  label: string;
  /** Optional IANA timezone for this calendar. */
  timezone?: string;
  /** Optional WhatsApp/contact phone used when `whatsappMode === 'PER_CALENDAR'`. */
  contactPhone?: string | null;
}

export interface BookingDraft {
  calendarId?: string;
  /** Visible collaborator label when multiple public calendars are active. */
  calendarLabel?: string;
  /** Optional collaborator contact phone resolved from the active calendar. */
  calendarContactPhone?: string | null;
  resourceId?: string;
  slot: {
    id: string;
    dateKey: string;
    fullDateLabel: string;
    startMin: number;
    endMin: number;
    startLabel: string;
    endLabel: string;
    scheduleAt: string;
    timezone: string;
  };
  items: BookingDraftItem[];
  totalDurationMinutes: number;
  pricing: {
    currency: string;
    subtotal: number;
    discountTotal: number;
    total: number;
    couponCode?: string | null;
    couponFallbackPending?: boolean;
    appliedOfferId?: string | null;
    benefitLabel?: string | null;
  };
  customer: BookingCustomerInput;
  metadata?: Record<string, unknown>;
}

export interface BookingSubmitResult {
  ok: boolean;
  redirectUrl?: string;
  message?: string;
}

export interface BookingSubmitAdapter {
  id: string;
  submit(
    draft: BookingDraft,
  ): void | BookingSubmitResult | Promise<void | BookingSubmitResult>;
  /**
   * Optional direct href (e.g. WhatsApp `https://wa.me/...`) so the UI can render
   * a native `<a>` link and avoid popup blockers on mobile browsers (iOS Safari).
   */
  getHref?(draft: BookingDraft): string | null;
  /** Optional general contact fallback href when no slot is selected or on error. */
  getGeneralContactHref?(): string | null;
}

export interface BookingPricingSummary {
  currency: string;
  basePrice: number;
  discountAmount: number;
  finalPrice: number;
  benefitLabel: string | null;
  appliedOfferId: string | null;
  isCoupon: boolean;
  isHappyHour: boolean;
}

export interface AggregatedCouponQuote {
  currency: string;
  subtotal: number;
  discountTotal: number;
  finalTotal: number;
  benefitLabel: string;
  appliedOfferId: string | null;
}

export interface CouponState {
  status: 'idle' | 'loading' | 'applied' | 'rejected' | 'fallback';
  code: string | null;
  message: string | null;
  quote: AggregatedCouponQuote | null;
}

export interface BookingLabels {
  calendarAriaLabel: string;
  calendarEyebrow: string;
  calendarSelectorLabel: string;
  calendarSelectorAriaLabel: string;
  noCalendarsMessage: string;
  prevWeek: string;
  today: string;
  nextWeek: string;
  weekNavAriaLabel: string;
  daysTablistAriaLabel: string;
  slotsAvailableShort: string;
  noSlotsShort: string;
  closedDayMessage: string;
  emptyDayMessage: string;
  viewNextWeek: string;
  realtimeFooterPrefix: string;
  happyHourActive: string;
  happyHourLabel: string;
  formEyebrow: string;
  formTitle: string;
  servicesLabel: string;
  sessionSingular: string;
  sessionPlural: string;
  selectServicePlaceholder: string;
  addAnotherServicePlaceholder: string;
  selectedServicesAriaLabel: string;
  customerNameLabel: string;
  customerNamePlaceholder: string;
  customerNotesLabel: string;
  customerNotesPlaceholder: string;
  couponToggle: string;
  couponLabel: string;
  couponPlaceholder: string;
  couponApply: string;
  couponAppliedPrefix: string;
  couponAppliedSuffix: string;
  couponRemove: string;
  couponEmptyError: string;
  couponRejectedFallback: string;
  couponNetworkFallback: string;
  couponResetNotice: string;
  selectedSlotLabel: string;
  placeholderNeedServiceAndSlot: string;
  placeholderNeedSlot: string;
  submitCta: string;
  submittingCta: string;
  generalContactPrompt: string;
  generalContactLink: string;
  errorTitle: string;
  errorGenericMessage: string;
  errorConnectionMessage: string;
  errorRetry: string;
  errorContactCta: string;
  loadingAriaLabel: string;
}

export const DEFAULT_BOOKING_LABELS: Readonly<BookingLabels> = {
  calendarAriaLabel: 'Agenda pública de disponibilidad',
  calendarEyebrow: 'Agenda de disponibilidad',
  calendarSelectorLabel: 'Profesional / Agenda',
  calendarSelectorAriaLabel: 'Seleccionar profesional o agenda',
  noCalendarsMessage:
    'En este momento no hay agendas disponibles en línea. Contáctanos directamente para coordinar tu hora.',
  prevWeek: '← Anterior',
  today: 'Hoy',
  nextWeek: 'Siguiente →',
  weekNavAriaLabel: 'Navegación de semanas',
  daysTablistAriaLabel: 'Días de la semana',
  slotsAvailableShort: 'disp.',
  noSlotsShort: 'Sin cupos',
  closedDayMessage: 'No hay atención programada para este día.',
  emptyDayMessage: 'No quedan cupos disponibles para este día.',
  viewNextWeek: 'Ver próxima semana →',
  realtimeFooterPrefix: 'Disponibilidad en tiempo real · Zona horaria:',
  happyHourActive: 'Happy Hour activo',
  happyHourLabel: 'Happy Hour',
  formEyebrow: 'Reserva rápida',
  formTitle: 'Completa tu solicitud',
  servicesLabel: 'Servicios',
  sessionSingular: 'sesión',
  sessionPlural: 'sesiones',
  selectServicePlaceholder: 'Selecciona un servicio…',
  addAnotherServicePlaceholder: 'Agregar otro servicio o repetir…',
  selectedServicesAriaLabel: 'Servicios seleccionados',
  customerNameLabel: 'Tu nombre',
  customerNamePlaceholder: 'Ej. Nombre y apellido',
  customerNotesLabel: 'Detalle o preferencia (opcional)',
  customerNotesPlaceholder: 'Ej. Preferencia de horario o comentario adicional',
  couponToggle: '¿Tienes un código de descuento?',
  couponLabel: 'Código de descuento',
  couponPlaceholder: 'Ej. BIENVENIDA15',
  couponApply: 'Aplicar',
  couponAppliedPrefix: 'Código',
  couponAppliedSuffix: 'aplicado.',
  couponRemove: 'Quitar',
  couponEmptyError: 'Ingresa un código de descuento antes de aplicar.',
  couponRejectedFallback:
    'El código no es válido o no aplica para los servicios y horario elegidos.',
  couponNetworkFallback:
    'No fue posible validar el código en línea en este momento.',
  couponResetNotice:
    'Al cambiar servicios u horario, vuelve a aplicar tu código para validar el descuento.',
  selectedSlotLabel: 'Horario seleccionado',
  placeholderNeedServiceAndSlot:
    'Agrega al menos un servicio y selecciona un horario disponible para continuar.',
  placeholderNeedSlot:
    'Selecciona un día y un horario disponible en el calendario para continuar.',
  submitCta: 'Solicitar hora seleccionada',
  submittingCta: 'Enviando solicitud…',
  generalContactPrompt: '¿Prefieres coordinar directo?',
  generalContactLink: 'Contactar directamente',
  errorTitle: 'No pudimos cargar la disponibilidad',
  errorGenericMessage:
    'Ocurrió un problema al consultar los horarios. Intenta nuevamente en unos segundos.',
  errorConnectionMessage: 'No fue posible conectar con el servicio de agenda.',
  errorRetry: 'Reintentar',
  errorContactCta: 'Contactar directamente',
  loadingAriaLabel: 'Cargando disponibilidad de la semana',
};

export type { PublicActiveOffer };
