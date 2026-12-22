const FALLBACK_WHATSAPP_PHONE = "56963564897";

export function normalizeWhatsappPhone(phone?: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits : FALLBACK_WHATSAPP_PHONE;
}

export interface BookingWhatsappParams {
  phone?: string;
  clientName?: string;
  notes?: string;
  serviceName: string;
  durationLabel?: string;
  fullDateLabel?: string;
  timeLabel?: string;
  basePriceFormatted: string;
  discountLabel?: string | null;
  discountAmountFormatted?: string | null;
  couponCode?: string | null;
  couponFallbackPending?: boolean;
  finalPriceFormatted: string;
}

export function buildBookingWhatsappUrl(params: BookingWhatsappParams): string {
  const cleanPhone = normalizeWhatsappPhone(params.phone);
  const trimmedName = params.clientName?.trim();
  const trimmedNotes = params.notes?.trim();

  const lines: string[] = [
    trimmedName
      ? `¡Hola Anami! Soy ${trimmedName} y me gustaría reservar una sesión:`
      : "¡Hola Anami! Me gustaría reservar una sesión:",
    `• Servicio: ${params.serviceName}${params.durationLabel ? ` (${params.durationLabel})` : ""}`,
  ];

  if (params.fullDateLabel && params.timeLabel) {
    lines.push(`• Horario solicitado: ${params.fullDateLabel} a las ${params.timeLabel} hrs`);
  }

  if (trimmedNotes) {
    lines.push(`• Detalle: ${trimmedNotes}`);
  }

  lines.push(`• Valor normal: ${params.basePriceFormatted}`);

  if (params.discountLabel && params.discountAmountFormatted) {
    lines.push(
      `• Beneficio aplicado: ${params.discountLabel} (-${params.discountAmountFormatted})`
    );
  } else if (params.couponCode && params.couponFallbackPending) {
    lines.push(`• Código de descuento a validar: ${params.couponCode}`);
  }

  lines.push(`• Total estimado: ${params.finalPriceFormatted}`);
  lines.push("¿Me podrías confirmar disponibilidad?");

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildSlotWhatsappUrl(
  phone: string | undefined,
  fullDateLabel: string,
  timeLabel: string
): string {
  const cleanPhone = normalizeWhatsappPhone(phone);
  const message = `Hola, vi disponibilidad en la web para el ${fullDateLabel} a las ${timeLabel} hrs. ¿Me podrías confirmar?`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsappUrl(phone?: string): string {
  const cleanPhone = normalizeWhatsappPhone(phone);
  const message =
    "Hola, revisé la agenda en la web de Anami Masoterapia y me gustaría consultar por una hora disponible.";
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
