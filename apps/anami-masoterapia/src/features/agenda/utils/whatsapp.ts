const FALLBACK_WHATSAPP_PHONE = "56963564897";

export function normalizeWhatsappPhone(phone?: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits : FALLBACK_WHATSAPP_PHONE;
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
