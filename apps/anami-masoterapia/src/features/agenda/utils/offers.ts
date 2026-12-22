import type { OfferSchedule, PublicActiveOffer } from "@ikedadev/sdk";
import {
  formatOfferDiscountLabel,
  isOfferScheduleActiveAt,
} from "@ikedadev/sdk/astro";
import type { AgendaServiceItem } from "../types";

const ISO_DAY_SHORT: Record<number, string> = {
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
  7: "Dom",
};

export interface EvaluatedServiceOffer {
  basePrice: number;
  discountAmount: number;
  finalPrice: number;
  currency: string;
  appliedOffer: PublicActiveOffer | null;
  isHappyHour: boolean;
  discountLabel: string | null;
}

export type ServiceCardOfferBadge =
  | {
      kind: "automatic";
      offerName: string;
      discountLabel: string;
      discountAmount: number;
      finalPrice: number;
    }
  | {
      kind: "happy_hour";
      offerName: string;
      discountLabel: string;
      scheduleLabel: string;
    };

export function formatClpAmount(amount: number, currency = "CLP"): string {
  const safe = Math.max(0, Math.round(amount));
  const formatted = `$${safe.toLocaleString("es-CL")}`;
  return currency && currency !== "CLP" ? `${formatted} ${currency}` : formatted;
}

export function isOfferCurrentlyValid(
  offer: PublicActiveOffer,
  now: Date = new Date()
): boolean {
  const nowMs = now.getTime();
  const startsMs = Date.parse(offer.starts_at);
  if (Number.isNaN(startsMs) || nowMs < startsMs) return false;
  if (offer.ends_at) {
    const endsMs = Date.parse(offer.ends_at);
    if (!Number.isNaN(endsMs) && nowMs > endsMs) return false;
  }
  return true;
}

export function isOfferTargetingService(
  offer: PublicActiveOffer,
  service: Pick<AgendaServiceItem, "id" | "categoryId">
): boolean {
  if (!Array.isArray(offer.targets) || offer.targets.length === 0) {
    return true;
  }

  return offer.targets.some((target) => {
    if (target.scope_type === "ALL") return true;
    if (target.scope_type === "ITEM" && target.target_id) {
      return target.target_id.toLowerCase() === service.id.toLowerCase();
    }
    if (
      target.scope_type === "CATEGORY" &&
      target.target_id &&
      service.categoryId
    ) {
      return target.target_id.toLowerCase() === service.categoryId.toLowerCase();
    }
    return false;
  });
}

export function hasOfferSchedule(offer: PublicActiveOffer): boolean {
  return Boolean(
    offer.conditions?.schedule &&
      Array.isArray(offer.conditions.schedule.windows) &&
      offer.conditions.schedule.windows.length > 0
  );
}

export function computeOfferDiscountForAmount(
  basePrice: number,
  offer: PublicActiveOffer
): number {
  if (basePrice <= 0) return 0;
  if (
    typeof offer.min_subtotal_amount === "number" &&
    basePrice < offer.min_subtotal_amount
  ) {
    return 0;
  }

  let discount = 0;
  if (offer.discount_type === "PERCENTAGE_BPS") {
    discount = Math.floor((basePrice * offer.discount_value) / 10_000);
  } else if (offer.discount_type === "FIXED_AMOUNT") {
    discount = Math.round(offer.discount_value);
  }

  if (
    typeof offer.max_discount_amount === "number" &&
    offer.max_discount_amount >= 0
  ) {
    discount = Math.min(discount, offer.max_discount_amount);
  }

  return Math.max(0, Math.min(basePrice, discount));
}

function formatDaysList(days: number[]): string {
  const unique = Array.from(
    new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))
  ).sort((a, b) => a - b);

  if (unique.length === 0) return "";
  if (unique.length === 7) return "Todos los días";

  // Detectar rango contiguo de >= 3 días (ej. Lun a Jue)
  const isContiguous =
    unique.length >= 3 &&
    unique.every((d, idx) => idx === 0 || d === unique[idx - 1] + 1);
  if (isContiguous) {
    return `${ISO_DAY_SHORT[unique[0]]} a ${ISO_DAY_SHORT[unique[unique.length - 1]]}`;
  }

  return unique.map((d) => ISO_DAY_SHORT[d]).join(", ");
}

export function formatOfferScheduleLabel(
  schedule: OfferSchedule | null | undefined
): string {
  if (!schedule || !Array.isArray(schedule.windows) || schedule.windows.length === 0) {
    return "";
  }

  const first = schedule.windows[0];
  const daysStr = formatDaysList(first.days ?? []);
  const timeStr = `${first.start}–${first.end}`;
  const base = daysStr ? `${daysStr} ${timeStr}` : timeStr;
  return schedule.windows.length > 1 ? `${base} (+)` : base;
}

/**
 * Resuelve la etiqueta de promoción para tarjetas de servicio en Home y selector de servicios:
 * - Promoción automática sin horario → devuelve `kind: "automatic"` (precio tachado + precio promocional).
 * - Promoción con Happy Hour (`conditions.schedule`) → devuelve `kind: "happy_hour"` (badge de horario, sin tachar precio).
 */
export function getServiceCardOfferBadge(
  service: Pick<AgendaServiceItem, "id" | "basePrice" | "currency" | "categoryId">,
  offers: readonly PublicActiveOffer[],
  now: Date = new Date()
): ServiceCardOfferBadge | null {
  const eligible = offers.filter(
    (offer) =>
      isOfferCurrentlyValid(offer, now) &&
      (offer.currency || "CLP").toUpperCase() ===
        (service.currency || "CLP").toUpperCase() &&
      isOfferTargetingService(offer, service) &&
      computeOfferDiscountForAmount(service.basePrice, offer) > 0
  );

  if (eligible.length === 0) return null;

  const alwaysOn = eligible.filter((offer) => !hasOfferSchedule(offer));
  if (alwaysOn.length > 0) {
    const best = alwaysOn.reduce((winner, current) => {
      const wDisc = computeOfferDiscountForAmount(service.basePrice, winner);
      const cDisc = computeOfferDiscountForAmount(service.basePrice, current);
      if (cDisc !== wDisc) return cDisc > wDisc ? current : winner;
      return current.priority < winner.priority ? current : winner;
    });

    const discountAmount = computeOfferDiscountForAmount(service.basePrice, best);
    return {
      kind: "automatic",
      offerName: best.name,
      discountLabel: `${formatOfferDiscountLabel(best, "es-CL")} dcto`,
      discountAmount,
      finalPrice: Math.max(0, service.basePrice - discountAmount),
    };
  }

  const scheduled = eligible.filter((offer) => hasOfferSchedule(offer));
  if (scheduled.length > 0) {
    const best = scheduled.reduce((winner, current) => {
      const wDisc = computeOfferDiscountForAmount(service.basePrice, winner);
      const cDisc = computeOfferDiscountForAmount(service.basePrice, current);
      if (cDisc !== wDisc) return cDisc > wDisc ? current : winner;
      return current.priority < winner.priority ? current : winner;
    });

    return {
      kind: "happy_hour",
      offerName: best.name,
      discountLabel: `${formatOfferDiscountLabel(best, "es-CL")} dcto`,
      scheduleLabel: formatOfferScheduleLabel(best.conditions?.schedule),
    };
  }

  return null;
}

/**
 * Evalúa localmente (100% en navegador, 0 llamadas HTTP) las promociones públicas
 * aplicables a un servicio en una fecha/hora de cita específica (`scheduleAt`).
 * - Vigencia (`starts_at`/`ends_at`) se evalúa contra `now`.
 * - Ventana de Happy Hour (`conditions.schedule`) se evalúa contra `scheduleAt` (hora pedida).
 */
export function evaluateServiceOffersAt(
  service: Pick<AgendaServiceItem, "id" | "basePrice" | "currency" | "categoryId">,
  offers: readonly PublicActiveOffer[],
  options: { now?: Date; scheduleAt?: Date | null } = {}
): EvaluatedServiceOffer {
  const now = options.now ?? new Date();
  const scheduleAt = options.scheduleAt ?? null;
  const currency = service.currency || "CLP";

  const applicable = offers.filter((offer) => {
    if (!isOfferCurrentlyValid(offer, now)) return false;
    if ((offer.currency || "CLP").toUpperCase() !== currency.toUpperCase()) {
      return false;
    }
    if (!isOfferTargetingService(offer, service)) return false;
    if (hasOfferSchedule(offer)) {
      if (!scheduleAt) return false;
      return isOfferScheduleActiveAt(offer.conditions?.schedule, scheduleAt);
    }
    return true;
  });

  if (applicable.length === 0) {
    return {
      basePrice: service.basePrice,
      discountAmount: 0,
      finalPrice: service.basePrice,
      currency,
      appliedOffer: null,
      isHappyHour: false,
      discountLabel: null,
    };
  }

  const best = applicable.reduce((winner, current) => {
    const wDisc = computeOfferDiscountForAmount(service.basePrice, winner);
    const cDisc = computeOfferDiscountForAmount(service.basePrice, current);
    if (cDisc !== wDisc) return cDisc > wDisc ? current : winner;
    return current.priority < winner.priority ? current : winner;
  });

  const discountAmount = computeOfferDiscountForAmount(service.basePrice, best);
  if (discountAmount <= 0) {
    return {
      basePrice: service.basePrice,
      discountAmount: 0,
      finalPrice: service.basePrice,
      currency,
      appliedOffer: null,
      isHappyHour: false,
      discountLabel: null,
    };
  }

  return {
    basePrice: service.basePrice,
    discountAmount,
    finalPrice: Math.max(0, service.basePrice - discountAmount),
    currency,
    appliedOffer: best,
    isHappyHour: hasOfferSchedule(best),
    discountLabel: `${formatOfferDiscountLabel(best, "es-CL")} dcto`,
  };
}
