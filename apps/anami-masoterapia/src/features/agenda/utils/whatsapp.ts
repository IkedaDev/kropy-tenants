const FALLBACK_WHATSAPP_PHONE = "56963564897";

export function normalizeWhatsappPhone(phone?: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits : FALLBACK_WHATSAPP_PHONE;
}

export interface BookingWhatsappServiceLine {
  name: string;
  durationLabel?: string;
  quantity: number;
}

export interface BookingWhatsappParams {
  phone?: string;
  clientName?: string;
  notes?: string;
  serviceName: string;
  durationLabel?: string;
  services?: BookingWhatsappServiceLine[];
  totalDurationMinutes?: number;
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
  ];

  const serviceList = params.services && params.services.length > 0 ? params.services : null;
  const totalCount = serviceList
    ? serviceList.reduce((acc, s) => acc + s.quantity, 0)
    : 1;

  if (serviceList && (serviceList.length > 1 || totalCount > 1)) {
    const durationSuffix =
      params.totalDurationMinutes && params.totalDurationMinutes > 0
        ? ` · ${params.totalDurationMinutes} min total`
        : "";
    lines.push(`• Servicios (${totalCount} sesiones${durationSuffix}):`);
    for (const item of serviceList) {
      lines.push(
        `  - ${item.quantity}× ${item.name}${item.durationLabel ? ` (${item.durationLabel})` : ""}`
      );
    }
  } else if (serviceList && serviceList.length === 1) {
    const only = serviceList[0];
    lines.push(
      `• Servicio: ${only.name}${only.durationLabel ? ` (${only.durationLabel})` : ""}`
    );
  } else {
    lines.push(
      `• Servicio: ${params.serviceName}${params.durationLabel ? ` (${params.durationLabel})` : ""}`
    );
  }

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
