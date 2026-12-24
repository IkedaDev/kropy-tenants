import type { OfferSchedule, PublicActiveOffer } from '@ikedadev/sdk';

export type { OfferSchedule, PublicActiveOffer };

const ISO_DAY_SHORT: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
};

const WEEKDAY_EN_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const ZERO_DECIMAL_CURRENCIES = new Set(['CLP', 'JPY', 'KRW', 'PYG', 'VND']);

/**
 * Minimal item shape accepted by pure offer targeting helpers.
 * Supports both camelCase (`BookingServiceItem`) and snake_case (`CatalogItemView`).
 */
export interface OfferTargetableItem {
  id: string;
  categoryId?: string | null;
  category_id?: string | null;
  variantId?: string | null;
  variant_id?: string | null;
}

/**
 * Minimal priced item shape accepted by pure offer evaluation helpers.
 */
export interface OfferEvaluableItem extends OfferTargetableItem {
  basePrice?: number;
  base_price?: number;
  currency?: string;
}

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
      kind: 'automatic';
      offerName: string;
      discountLabel: string;
      discountAmount: number;
      finalPrice: number;
    }
  | {
      kind: 'happy_hour';
      offerName: string;
      discountLabel: string;
      scheduleLabel: string;
    };

export type CatalogItemOfferPresentation =
  | {
      kind: 'automatic';
      offerId: string;
      offerName: string;
      /** Compact badge label (e.g. `10% OFF` or `-$5.000`). */
      badgeLabel: string;
      /** Descriptive discount label (e.g. `10% dcto`). */
      discountLabel: string;
      discountAmount: number;
      basePrice: number;
      finalPrice: number;
      currency: string;
    }
  | {
      kind: 'happy_hour';
      offerId: string;
      offerName: string;
      /** Compact badge label (e.g. `15% OFF` or `-$5.000`). */
      badgeLabel: string;
      /** Descriptive discount label (e.g. `15% dcto`). */
      discountLabel: string;
      scheduleLabel: string;
      basePrice: number;
      currency: string;
    };

export interface DemoPublicOffersOptions {
  /** Items used to anchor the automatic promotion (and optionally Happy Hour). */
  items: ReadonlyArray<Pick<OfferEvaluableItem, 'id' | 'currency'>>;
  /** IANA timezone for Happy Hour schedule (default: `'America/Santiago'`). */
  timezone?: string;
  /** ISO 4217 currency code (defaults to first item's currency or `'CLP'`). */
  currency?: string;
  /**
   * Controls who receives the demo Happy Hour promotion:
   * - `'ALL'` (default): `scope_type: 'ALL'` (compatible with all items/services).
   * - `'ITEMS'`: targets exclusively the provided `items` IDs (e.g. services only, excluding retail products).
   */
  happyHourTargetScope?: 'ALL' | 'ITEMS';
}

function readItemBasePrice(item: OfferEvaluableItem): number {
  const raw = typeof item.basePrice === 'number' ? item.basePrice : item.base_price;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
}

function readItemCurrency(item: OfferEvaluableItem): string {
  return (item.currency || 'CLP').trim().toUpperCase();
}

function readItemCategoryId(item: OfferTargetableItem): string | null {
  const raw = item.categoryId ?? item.category_id ?? null;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

function readItemVariantId(item: OfferTargetableItem): string | null {
  const raw = item.variantId ?? item.variant_id ?? null;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

/**
 * Defense-in-depth guard ensuring COUPON offers (including `DEMO`) are never
 * presented as automatic card/detail discounts even if an extended offer object
 * is passed in at runtime.
 */
export function isPublicDirectOffer(offer: PublicActiveOffer): boolean {
  const candidate = offer as PublicActiveOffer & {
    offer_type?: unknown;
    code?: unknown;
  };
  if (typeof candidate.offer_type === 'string' && candidate.offer_type.toUpperCase() === 'COUPON') {
    return false;
  }
  if (typeof candidate.code === 'string' && candidate.code.trim().length > 0) {
    return false;
  }
  return true;
}

/**
 * Formatea un monto monetario respetando la moneda y el locale configurados.
 * Para CLP mantiene el formato estándar `$25.000` (sin código duplicado).
 */
export function formatMoneyAmount(
  amount: number,
  currency = 'CLP',
  locale = 'es-CL',
): string {
  const safe = Math.max(0, Math.round(amount));
  const normalizedCurrency = (currency || 'CLP').trim().toUpperCase();

  if (normalizedCurrency === 'CLP') {
    return `$${safe.toLocaleString(locale)}`;
  }

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalizedCurrency,
      maximumFractionDigits: ZERO_DECIMAL_CURRENCIES.has(normalizedCurrency) ? 0 : 2,
    }).format(safe);
  } catch {
    return `$${safe.toLocaleString(locale)} ${normalizedCurrency}`;
  }
}

function parseHhmmToMinutes(value: string, allow24: boolean): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (allow24 && hours === 24 && minutes === 0) return 24 * 60;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Evalúa si un instante `at` cae dentro de alguna ventana del `OfferSchedule`
 * (implementación pura 100% agnóstica a cliente/servidor, sin runtime del SDK).
 */
export function isOfferScheduleActiveAt(
  schedule: OfferSchedule | null | undefined,
  at: Date = new Date(),
): boolean {
  if (!schedule) return true;
  if (!Array.isArray(schedule.windows) || schedule.windows.length === 0) {
    return false;
  }
  if (Number.isNaN(at.getTime())) return false;

  let parts: Intl.DateTimeFormatPart[];
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: schedule.timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    parts = formatter.formatToParts(at);
  } catch {
    return false;
  }

  const weekdayToken = parts.find((p) => p.type === 'weekday')?.value ?? '';
  const hourToken = parts.find((p) => p.type === 'hour')?.value ?? '';
  const minuteToken = parts.find((p) => p.type === 'minute')?.value ?? '';
  const isoDay = WEEKDAY_EN_TO_ISO[weekdayToken];
  const rawHour = Number(hourToken);
  const rawMinute = Number(minuteToken);

  if (!isoDay || !Number.isFinite(rawHour) || !Number.isFinite(rawMinute)) {
    return false;
  }

  const localMinutes = (rawHour % 24) * 60 + rawMinute;
  for (const win of schedule.windows) {
    if (!Array.isArray(win.days) || !win.days.includes(isoDay)) continue;
    const startMin = parseHhmmToMinutes(win.start, false);
    const endMin = parseHhmmToMinutes(win.end, true);
    if (startMin === null || endMin === null || startMin >= endMin) continue;
    if (localMinutes >= startMin && localMinutes < endMin) {
      return true;
    }
  }

  return false;
}

export function formatOfferDiscountLabel(
  offer: Pick<PublicActiveOffer, 'discount_type' | 'discount_value' | 'currency'>,
  locale = 'es-CL',
): string {
  if (offer.discount_type === 'PERCENTAGE_BPS') {
    const pct = offer.discount_value / 100;
    const formattedPct = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 2,
    }).format(pct);
    return `${formattedPct}%`;
  }
  return formatMoneyAmount(offer.discount_value, offer.currency || 'CLP', locale);
}

/**
 * Formatea una etiqueta corta de badge para tarjetas de catálogo:
 * - Porcentaje → `10% OFF`
 * - Monto fijo → `-$5.000`
 */
export function formatOfferBadgeShortLabel(
  offer: Pick<PublicActiveOffer, 'discount_type' | 'discount_value' | 'currency'>,
  locale = 'es-CL',
): string {
  const base = formatOfferDiscountLabel(offer, locale);
  if (offer.discount_type === 'PERCENTAGE_BPS') {
    return `${base} OFF`;
  }
  return `-${base}`;
}

export function isOfferCurrentlyValid(
  offer: PublicActiveOffer,
  now: Date = new Date(),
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
  service: OfferTargetableItem,
): boolean {
  if (!Array.isArray(offer.targets) || offer.targets.length === 0) {
    return true;
  }

  const categoryId = readItemCategoryId(service);
  const variantId = readItemVariantId(service);

  return offer.targets.some((target) => {
    if (target.scope_type === 'ALL') return true;
    if (target.scope_type === 'ITEM' && target.target_id) {
      return target.target_id.toLowerCase() === service.id.toLowerCase();
    }
    if (target.scope_type === 'VARIANT' && target.target_id && variantId) {
      return target.target_id.toLowerCase() === variantId.toLowerCase();
    }
    if (target.scope_type === 'CATEGORY' && target.target_id && categoryId) {
      return target.target_id.toLowerCase() === categoryId.toLowerCase();
    }
    return false;
  });
}

export function hasOfferSchedule(offer: PublicActiveOffer): boolean {
  return Boolean(
    offer.conditions?.schedule &&
      Array.isArray(offer.conditions.schedule.windows) &&
      offer.conditions.schedule.windows.length > 0,
  );
}

export function computeOfferDiscountForAmount(
  basePrice: number,
  offer: PublicActiveOffer,
): number {
  if (basePrice <= 0) return 0;
  if (
    typeof offer.min_subtotal_amount === 'number' &&
    basePrice < offer.min_subtotal_amount
  ) {
    return 0;
  }

  let discount = 0;
  if (offer.discount_type === 'PERCENTAGE_BPS') {
    discount = Math.floor((basePrice * offer.discount_value) / 10_000);
  } else if (offer.discount_type === 'FIXED_AMOUNT') {
    discount = Math.round(offer.discount_value);
  }

  if (
    typeof offer.max_discount_amount === 'number' &&
    offer.max_discount_amount >= 0
  ) {
    discount = Math.min(discount, offer.max_discount_amount);
  }

  return Math.max(0, Math.min(basePrice, discount));
}

function formatDaysList(days: number[]): string {
  const unique = Array.from(
    new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)),
  ).sort((a, b) => a - b);

  if (unique.length === 0) return '';
  if (unique.length === 7) return 'Todos los días';

  const isContiguous =
    unique.length >= 3 &&
    unique.every((d, idx) => idx === 0 || d === (unique[idx - 1] ?? -1) + 1);
  if (isContiguous) {
    const firstDay = unique[0];
    const lastDay = unique[unique.length - 1];
    if (firstDay !== undefined && lastDay !== undefined) {
      return `${ISO_DAY_SHORT[firstDay] ?? ''} a ${ISO_DAY_SHORT[lastDay] ?? ''}`;
    }
  }

  return unique.map((d) => ISO_DAY_SHORT[d]).join(', ');
}

export function formatOfferScheduleLabel(
  schedule: OfferSchedule | null | undefined,
): string {
  if (!schedule || !Array.isArray(schedule.windows) || schedule.windows.length === 0) {
    return '';
  }

  const first = schedule.windows[0];
  if (!first) return '';
  const daysStr = formatDaysList(first.days ?? []);
  const timeStr = `${first.start}–${first.end}`;
  const base = daysStr ? `${daysStr} ${timeStr}` : timeStr;
  return schedule.windows.length > 1 ? `${base} (+)` : base;
}

function pickBestOfferForPrice(
  basePrice: number,
  candidates: readonly PublicActiveOffer[],
): PublicActiveOffer {
  return candidates.reduce((winner, current) => {
    const wDisc = computeOfferDiscountForAmount(basePrice, winner);
    const cDisc = computeOfferDiscountForAmount(basePrice, current);
    if (cDisc !== wDisc) return cDisc > wDisc ? current : winner;
    return current.priority < winner.priority ? current : winner;
  });
}

function selectBestCardOffer(
  item: OfferEvaluableItem,
  offers: readonly PublicActiveOffer[],
  now: Date,
): { kind: 'automatic' | 'happy_hour'; offer: PublicActiveOffer; basePrice: number; currency: string } | null {
  const basePrice = readItemBasePrice(item);
  const currency = readItemCurrency(item);
  if (basePrice <= 0 || offers.length === 0) return null;

  const eligible = offers.filter(
    (offer) =>
      isPublicDirectOffer(offer) &&
      isOfferCurrentlyValid(offer, now) &&
      (offer.currency || 'CLP').toUpperCase() === currency &&
      isOfferTargetingService(offer, item) &&
      computeOfferDiscountForAmount(basePrice, offer) > 0,
  );

  if (eligible.length === 0) return null;

  const alwaysOn = eligible.filter((offer) => !hasOfferSchedule(offer));
  if (alwaysOn.length > 0) {
    return {
      kind: 'automatic',
      offer: pickBestOfferForPrice(basePrice, alwaysOn),
      basePrice,
      currency,
    };
  }

  const scheduled = eligible.filter((offer) => hasOfferSchedule(offer));
  if (scheduled.length > 0) {
    return {
      kind: 'happy_hour',
      offer: pickBestOfferForPrice(basePrice, scheduled),
      basePrice,
      currency,
    };
  }

  return null;
}

/**
 * Resuelve la presentación de oferta pública para tarjetas y vistas de detalle SSG:
 * - Automática sin franja horaria → `kind: 'automatic'` (badge `10% OFF` / `-$5.000` + precio promocional).
 * - Happy Hour (`conditions.schedule`) → `kind: 'happy_hour'` (badge informativo sin tachar precio base).
 * - Cupones (`COUPON`) → jamás se devuelven.
 */
export function resolveCatalogItemOffer(
  item: OfferEvaluableItem,
  offers: readonly PublicActiveOffer[],
  now: Date = new Date(),
  locale = 'es-CL',
): CatalogItemOfferPresentation | null {
  const selected = selectBestCardOffer(item, offers, now);
  if (!selected) return null;

  const { kind, offer, basePrice, currency } = selected;
  const badgeLabel = formatOfferBadgeShortLabel(offer, locale);
  const discountLabel = `${formatOfferDiscountLabel(offer, locale)} dcto`;

  if (kind === 'automatic') {
    const discountAmount = computeOfferDiscountForAmount(basePrice, offer);
    return {
      kind: 'automatic',
      offerId: offer.id,
      offerName: offer.name,
      badgeLabel,
      discountLabel,
      discountAmount,
      basePrice,
      finalPrice: Math.max(0, basePrice - discountAmount),
      currency,
    };
  }

  return {
    kind: 'happy_hour',
    offerId: offer.id,
    offerName: offer.name,
    badgeLabel,
    discountLabel,
    scheduleLabel: formatOfferScheduleLabel(offer.conditions?.schedule),
    basePrice,
    currency,
  };
}

/**
 * Resuelve la etiqueta de promoción para tarjetas de servicio y selector:
 * - Promoción automática sin horario → `kind: "automatic"` (precio tachado + precio promocional).
 * - Promoción con Happy Hour (`conditions.schedule`) → `kind: "happy_hour"` (badge de horario).
 */
export function getServiceCardOfferBadge(
  service: OfferEvaluableItem,
  offers: readonly PublicActiveOffer[],
  now: Date = new Date(),
  locale = 'es-CL',
): ServiceCardOfferBadge | null {
  const selected = selectBestCardOffer(service, offers, now);
  if (!selected) return null;

  const { kind, offer, basePrice } = selected;
  if (kind === 'automatic') {
    const discountAmount = computeOfferDiscountForAmount(basePrice, offer);
    return {
      kind: 'automatic',
      offerName: offer.name,
      discountLabel: `${formatOfferDiscountLabel(offer, locale)} dcto`,
      discountAmount,
      finalPrice: Math.max(0, basePrice - discountAmount),
    };
  }

  return {
    kind: 'happy_hour',
    offerName: offer.name,
    discountLabel: `${formatOfferDiscountLabel(offer, locale)} dcto`,
    scheduleLabel: formatOfferScheduleLabel(offer.conditions?.schedule),
  };
}

/**
 * Evalúa localmente (100% puro, 0 llamadas HTTP) las promociones públicas
 * aplicables a un servicio en una fecha/hora de cita específica (`scheduleAt`).
 * - Vigencia (`starts_at`/`ends_at`) se evalúa contra `now`.
 * - Ventana de Happy Hour (`conditions.schedule`) se evalúa contra `scheduleAt`.
 */
export function evaluateServiceOffersAt(
  service: OfferEvaluableItem,
  offers: readonly PublicActiveOffer[],
  options: { now?: Date; scheduleAt?: Date | null; locale?: string } = {},
): EvaluatedServiceOffer {
  const now = options.now ?? new Date();
  const scheduleAt = options.scheduleAt ?? null;
  const locale = options.locale ?? 'es-CL';
  const basePrice = readItemBasePrice(service);
  const currency = readItemCurrency(service);

  const applicable = offers.filter((offer) => {
    if (!isPublicDirectOffer(offer)) return false;
    if (!isOfferCurrentlyValid(offer, now)) return false;
    if ((offer.currency || 'CLP').toUpperCase() !== currency) {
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
      basePrice,
      discountAmount: 0,
      finalPrice: basePrice,
      currency,
      appliedOffer: null,
      isHappyHour: false,
      discountLabel: null,
    };
  }

  const best = pickBestOfferForPrice(basePrice, applicable);
  const discountAmount = computeOfferDiscountForAmount(basePrice, best);
  if (discountAmount <= 0) {
    return {
      basePrice,
      discountAmount: 0,
      finalPrice: basePrice,
      currency,
      appliedOffer: null,
      isHappyHour: false,
      discountLabel: null,
    };
  }

  return {
    basePrice,
    discountAmount,
    finalPrice: Math.max(0, basePrice - discountAmount),
    currency,
    appliedOffer: best,
    isHappyHour: hasOfferSchedule(best),
    discountLabel: `${formatOfferDiscountLabel(best, locale)} dcto`,
  };
}

/**
 * Construye el set estándar de ofertas públicas para modo demo (sin `IKEDA_API_KEY`):
 * - 1 promoción automática (`10% OFF` sobre el primer ítem).
 * - 1 promoción Happy Hour (`15% OFF` Lun–Vie 10:00–13:00).
 *
 * **SOLO para modo demo sin `IKEDA_API_KEY`**. Nunca instanciar en tenants productivos.
 */
export function createDemoPublicOffers(
  options: DemoPublicOffersOptions,
): PublicActiveOffer[] {
  const timezone = options.timezone?.trim() || 'America/Santiago';
  const firstItem = options.items[0];
  const currency = (
    options.currency ??
    firstItem?.currency ??
    'CLP'
  )
    .trim()
    .toUpperCase();

  const happyHourTargets =
    options.happyHourTargetScope === 'ITEMS' && options.items.length > 0
      ? options.items.map((item, idx) => ({
          id: `demo-target-hh-${idx + 1}`,
          scope_type: 'ITEM' as const,
          target_id: item.id,
        }))
      : [
          {
            id: 'demo-target-all',
            scope_type: 'ALL' as const,
            target_id: null,
          },
        ];

  return [
    ...(firstItem
      ? [
          {
            id: 'demo-offer-auto',
            name: 'Tarifa Preferencial',
            description: 'Promoción automática de demostración',
            discount_type: 'PERCENTAGE_BPS' as const,
            discount_value: 1000, // 10%
            currency,
            min_subtotal_amount: 0,
            max_discount_amount: null,
            starts_at: '2025-01-01T00:00:00Z',
            ends_at: '2030-12-31T23:59:59Z',
            priority: 20,
            is_stackable: false,
            conditions_version: 1,
            updated_at: '2026-01-01T00:00:00Z',
            conditions: {},
            targets: [
              {
                id: 'demo-target-first-service',
                scope_type: 'ITEM' as const,
                target_id: firstItem.id,
              },
            ],
          },
        ]
      : []),
    {
      id: 'demo-offer-happy-hour',
      name: 'Mañanas Preferenciales',
      description: 'Descuento especial en horario matutino',
      discount_type: 'PERCENTAGE_BPS',
      discount_value: 1500, // 15%
      currency,
      min_subtotal_amount: 0,
      max_discount_amount: null,
      starts_at: '2025-01-01T00:00:00Z',
      ends_at: '2030-12-31T23:59:59Z',
      priority: 10,
      is_stackable: false,
      conditions_version: 1,
      updated_at: '2026-01-01T00:00:00Z',
      conditions: {
        schedule: {
          timezone,
          windows: [{ days: [1, 2, 3, 4, 5], start: '10:00', end: '13:00' }],
        },
      },
      targets: happyHourTargets,
    },
  ];
}
