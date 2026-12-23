import type {
  BookingDraft,
  BookingSubmitAdapter,
  BookingWhatsAppMode,
} from '../core/types.js';
import { formatMoneyAmount } from '../core/offers.js';

export interface WhatsAppSubmitAdapterOptions {
  /** Teléfono general del negocio con código de país (solo dígitos o con `+`/espacios). */
  phone: string;
  /**
   * Modo de enrutamiento de WhatsApp:
   * - `'GENERAL'` (default): siempre envía al `phone` general del negocio.
   * - `'PER_CALENDAR'`: usa `draft.calendarContactPhone` si es válido, con fallback obligatorio a `phone`.
   */
  whatsappMode?: BookingWhatsAppMode;
  /** Nombre visible del negocio para el saludo (opcional; si se omite usa saludo neutro). */
  businessName?: string;
  /** Locale para formateo monetario en el mensaje. Default: `"es-CL"`. */
  locale?: string;
  /** Etiqueta singular/plural para el conteo de sesiones. */
  sessionPluralLabel?: string;
  /** Mensaje personalizado opcional para consulta general sin horario seleccionado. */
  generalMessage?: string;
  /** Formateador personalizado opcional del texto completo de reserva. */
  formatMessage?: (draft: BookingDraft) => string;
  /** Acción al invocar `submit(draft)` de forma imperativa (default: `window.open(..., "_blank", "noopener,noreferrer")`). */
  onOpenUrl?: (url: string, draft: BookingDraft) => void;
}

export function normalizeWhatsAppPhone(phone?: string): string {
  return (phone ?? '').replace(/\D/g, '');
}

export function buildWhatsAppBookingMessage(
  draft: BookingDraft,
  options: Pick<
    WhatsAppSubmitAdapterOptions,
    'businessName' | 'locale' | 'sessionPluralLabel'
  > = {},
): string {
  const locale = options.locale ?? 'es-CL';
  const sessionPlural = options.sessionPluralLabel ?? 'sesiones';
  const greetingTarget = options.businessName?.trim()
    ? ` ${options.businessName.trim()}`
    : '';
  const trimmedName = draft.customer.name.trim();
  const trimmedNotes = draft.customer.notes?.trim();

  const lines: string[] = [
    trimmedName
      ? `¡Hola${greetingTarget}! Soy ${trimmedName} y me gustaría reservar una cita:`
      : `¡Hola${greetingTarget}! Me gustaría reservar una cita:`,
  ];

  const trimmedCalendarLabel = draft.calendarLabel?.trim();
  if (trimmedCalendarLabel) {
    lines.push(`• Profesional: ${trimmedCalendarLabel}`);
  }

  const totalCount = draft.items.reduce((acc, item) => acc + item.quantity, 0);

  if (draft.items.length > 1 || totalCount > 1) {
    const durationSuffix =
      draft.totalDurationMinutes > 0
        ? ` · ${draft.totalDurationMinutes} min total`
        : '';
    lines.push(`• Servicios (${totalCount} ${sessionPlural}${durationSuffix}):`);
    for (const item of draft.items) {
      lines.push(
        `  - ${item.quantity}× ${item.name}${item.durationLabel ? ` (${item.durationLabel})` : ''}`,
      );
    }
  } else if (draft.items.length === 1) {
    const only = draft.items[0];
    if (only) {
      lines.push(
        `• Servicio: ${only.name}${only.durationLabel ? ` (${only.durationLabel})` : ''}`,
      );
    }
  }

  if (draft.slot.fullDateLabel && draft.slot.startLabel) {
    lines.push(
      `• Horario solicitado: ${draft.slot.fullDateLabel} a las ${draft.slot.startLabel} hrs`,
    );
  }

  if (trimmedNotes) {
    lines.push(`• Detalle: ${trimmedNotes}`);
  }

  if (draft.pricing.subtotal > 0 || draft.pricing.total > 0) {
    const baseFormatted = formatMoneyAmount(
      draft.pricing.subtotal,
      draft.pricing.currency,
      locale,
    );
    const totalFormatted = formatMoneyAmount(
      draft.pricing.total,
      draft.pricing.currency,
      locale,
    );

    lines.push(`• Valor normal: ${baseFormatted}`);

    if (draft.pricing.discountTotal > 0 && draft.pricing.benefitLabel) {
      const discountFormatted = formatMoneyAmount(
        draft.pricing.discountTotal,
        draft.pricing.currency,
        locale,
      );
      lines.push(
        `• Beneficio aplicado: ${draft.pricing.benefitLabel} (-${discountFormatted})`,
      );
    } else if (draft.pricing.couponCode && draft.pricing.couponFallbackPending) {
      lines.push(`• Código de descuento a validar: ${draft.pricing.couponCode}`);
    }

    lines.push(`• Total estimado: ${totalFormatted}`);
  }

  lines.push('¿Me podrías confirmar disponibilidad?');

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  if (cleanPhone.length < 8) return null;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Crea un `BookingSubmitAdapter` para cierre por WhatsApp.
 * Provee `getHref(draft)` para renderizar enlaces `<a>` nativos (evitando bloqueos de popup en iOS Safari)
 * y `submit(draft)` para integraciones imperativas.
 */
export function createWhatsAppSubmitAdapter(
  options: WhatsAppSubmitAdapterOptions,
): BookingSubmitAdapter {
  const resolveTargetPhone = (draft: BookingDraft): string => {
    if (options.whatsappMode === 'PER_CALENDAR') {
      const calPhone = normalizeWhatsAppPhone(draft.calendarContactPhone ?? undefined);
      if (calPhone.length >= 8) {
        return calPhone;
      }
    }
    return options.phone;
  };

  const buildDraftUrl = (draft: BookingDraft): string | null => {
    const message = options.formatMessage
      ? options.formatMessage(draft)
      : buildWhatsAppBookingMessage(draft, {
          businessName: options.businessName,
          locale: options.locale,
          sessionPluralLabel: options.sessionPluralLabel,
        });
    return buildWhatsAppUrl(resolveTargetPhone(draft), message);
  };

  return {
    id: 'whatsapp',

    getHref(draft: BookingDraft): string | null {
      return buildDraftUrl(draft);
    },

    getGeneralContactHref(): string | null {
      const target = options.businessName?.trim()
        ? ` de ${options.businessName.trim()}`
        : '';
      const message =
        options.generalMessage ??
        `Hola, revisé la agenda web${target} y me gustaría consultar por una hora disponible.`;
      return buildWhatsAppUrl(options.phone, message);
    },

    submit(draft: BookingDraft) {
      const url = buildDraftUrl(draft);
      if (!url) {
        return {
          ok: false,
          message: 'No hay un teléfono de contacto configurado para completar la solicitud.',
        };
      }

      if (options.onOpenUrl) {
        options.onOpenUrl(url, draft);
      } else if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer');
      }

      return { ok: true, redirectUrl: url };
    },
  };
}
