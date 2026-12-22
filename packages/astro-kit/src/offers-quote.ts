import {
  IkedaApiError,
  isModuleDisabledError,
  type CatalogItem,
  type DiscountType,
  type IkedaClient,
  type OfferEvaluationResult,
  type OfferType,
} from '@ikedadev/sdk';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATETIME_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const MAX_COUPON_LENGTH = 40;
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 20;

export const NEUTRAL_COUPON_REJECTED_MESSAGE =
  'El código no es válido o no aplica para este servicio y horario.';

export const QUOTE_FALLBACK_MESSAGE =
  'No fue posible validar el código en este momento. Puedes incluirlo en tu mensaje de WhatsApp.';

export const QUOTE_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export interface PublicOfferQuoteRequest {
  item_id: string;
  variant_id?: string | null;
  quantity?: number;
  schedule_at?: string | null;
  coupon_code?: string | null;
}

export interface PublicAppliedOfferItem {
  offer_id: string;
  offer_type: OfferType;
  name: string;
  code: string | null;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
}

export interface PublicOfferQuoteData {
  item_id: string;
  variant_id: string | null;
  quantity: number;
  unit_price: number;
  currency: string;
  subtotal: number;
  discount_total: number;
  final_total: number;
  schedule_at: string | null;
  applied_offers: PublicAppliedOfferItem[];
}

export interface PublicOfferQuoteResponse {
  ok: boolean;
  mode: 'live' | 'fallback';
  coupon_applied: boolean;
  coupon_code: string | null;
  message?: string;
  error?: string;
  quote: PublicOfferQuoteData | null;
}

export interface OfferQuoteClient {
  catalog: Pick<IkedaClient['catalog'], 'getItemById'>;
  offers: Pick<IkedaClient['offers'], 'evaluate'>;
}

export interface PublicOfferQuoteOptions {
  /** Optional custom neutral message when a coupon is rejected (anti-enumeration). */
  rejectedCouponMessage?: string;
  /** Optional custom fallback message when offers/backend are unavailable. */
  fallbackMessage?: string;
}

function jsonResponse(body: PublicOfferQuoteResponse, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: QUOTE_SECURITY_HEADERS,
  });
}

function parseAndValidateBody(raw: unknown):
  | {
      ok: true;
      data: {
        item_id: string;
        variant_id: string | null;
        quantity: number;
        schedule_at: string | null;
        coupon_code: string | null;
      };
    }
  | { ok: false; message: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, message: 'El cuerpo de la solicitud debe ser un objeto JSON válido.' };
  }

  const record = raw as Record<string, unknown>;

  if (typeof record.item_id !== 'string' || !UUID_REGEX.test(record.item_id.trim())) {
    return { ok: false, message: 'Debes indicar un `item_id` UUID válido.' };
  }
  const item_id = record.item_id.trim();

  let variant_id: string | null = null;
  if (record.variant_id !== undefined && record.variant_id !== null && record.variant_id !== '') {
    if (typeof record.variant_id !== 'string' || !UUID_REGEX.test(record.variant_id.trim())) {
      return { ok: false, message: 'El campo `variant_id` debe ser un UUID válido.' };
    }
    variant_id = record.variant_id.trim();
  }

  let quantity = 1;
  if (record.quantity !== undefined && record.quantity !== null) {
    if (
      typeof record.quantity !== 'number' ||
      !Number.isInteger(record.quantity) ||
      record.quantity < MIN_QUANTITY ||
      record.quantity > MAX_QUANTITY
    ) {
      return {
        ok: false,
        message: `El campo \`quantity\` debe ser un entero entre ${MIN_QUANTITY} y ${MAX_QUANTITY}.`,
      };
    }
    quantity = record.quantity;
  }

  let schedule_at: string | null = null;
  if (record.schedule_at !== undefined && record.schedule_at !== null && record.schedule_at !== '') {
    if (typeof record.schedule_at !== 'string') {
      return { ok: false, message: 'El campo `schedule_at` debe ser una fecha ISO-8601 válida.' };
    }
    const trimmedDate = record.schedule_at.trim();
    const parsedDate = new Date(trimmedDate);
    if (!ISO_DATETIME_WITH_TZ_REGEX.test(trimmedDate) || Number.isNaN(parsedDate.getTime())) {
      return {
        ok: false,
        message: 'El campo `schedule_at` debe incluir fecha, hora y zona horaria en formato ISO-8601.',
      };
    }
    schedule_at = parsedDate.toISOString();
  }

  let coupon_code: string | null = null;
  if (record.coupon_code !== undefined && record.coupon_code !== null) {
    if (typeof record.coupon_code !== 'string') {
      return { ok: false, message: 'El campo `coupon_code` debe ser texto.' };
    }
    const normalized = record.coupon_code
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .trim()
      .toUpperCase();
    if (normalized.length > MAX_COUPON_LENGTH) {
      return {
        ok: false,
        message: `El código de descuento no puede superar los ${MAX_COUPON_LENGTH} caracteres.`,
      };
    }
    coupon_code = normalized.length > 0 ? normalized : null;
  }

  return {
    ok: true,
    data: {
      item_id,
      variant_id,
      quantity,
      schedule_at,
      coupon_code,
    },
  };
}

function resolveAuthoritativePrice(
  item: CatalogItem,
  variantId: string | null,
): { unitPrice: number; currency: string; variantId: string | null } | null {
  if (!item.is_active) return null;

  const currency = (item.currency || 'CLP').trim().toUpperCase();

  if (!variantId) {
    return {
      unitPrice: Math.max(0, Math.round(item.base_price)),
      currency,
      variantId: null,
    };
  }

  const variants =
    'variants' in item && Array.isArray(item.variants)
      ? (item.variants as Array<{
          id: string;
          is_active?: boolean;
          price_override?: number | null;
          price?: number | null;
        }>)
      : [];

  const matched = variants.find((v) => v.id === variantId && v.is_active !== false);
  if (!matched) return null;

  const rawPrice =
    typeof matched.price_override === 'number'
      ? matched.price_override
      : typeof matched.price === 'number'
        ? matched.price
        : item.base_price;

  return {
    unitPrice: Math.max(0, Math.round(rawPrice)),
    currency,
    variantId: matched.id,
  };
}

function mapAppliedOffers(evaluation: OfferEvaluationResult): PublicAppliedOfferItem[] {
  return (evaluation.applied_offers ?? []).map((offer) => ({
    offer_id: offer.offer_id,
    offer_type: offer.offer_type,
    name: offer.name,
    code: offer.code,
    discount_type: offer.discount_type,
    discount_value: offer.discount_value,
    discount_amount: offer.discount_amount,
  }));
}

/**
 * Pure, injectable public offer & coupon quote handler for Astro SSR endpoints
 * and Cloudflare Workers.
 *
 * Security invariants:
 * - Zero `import.meta.env` or global state inside `@kropy/astro-kit`.
 * - Never trusts client-supplied prices: always resolves `unit_price`, `currency`
 *   and `category_id` authoritatively via `client.catalog.getItemById(...)`.
 * - Sends `schedule_at` (never `at`) to `client.offers.evaluate(...)` so campaign
 *   validity uses server `now` while Happy Hour windows evaluate on appointment time.
 * - Anti-enumeration: collapses all coupon rejection statuses into a single neutral
 *   Spanish message without exposing counters or internal rules.
 * - Always emits `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
 */
export async function handlePublicOfferQuote(
  client: OfferQuoteClient | null,
  request: Request,
  options: PublicOfferQuoteOptions = {},
): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(
      {
        ok: false,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        error: 'METHOD_NOT_ALLOWED',
        message: 'Método no permitido. Usa POST.',
        quote: null,
      },
      405,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse(
      {
        ok: false,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        error: 'INVALID_JSON',
        message: 'No se pudo leer el cuerpo JSON de la solicitud.',
        quote: null,
      },
      400,
    );
  }

  const validated = parseAndValidateBody(rawBody);
  if (!validated.ok) {
    return jsonResponse(
      {
        ok: false,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        error: 'VALIDATION_ERROR',
        message: validated.message,
        quote: null,
      },
      400,
    );
  }

  const { item_id, variant_id, quantity, schedule_at, coupon_code } = validated.data;
  const rejectedMessage = options.rejectedCouponMessage ?? NEUTRAL_COUPON_REJECTED_MESSAGE;
  const fallbackMessage = options.fallbackMessage ?? QUOTE_FALLBACK_MESSAGE;

  if (!client) {
    return jsonResponse({
      ok: true,
      mode: 'fallback',
      coupon_applied: false,
      coupon_code: null,
      message: fallbackMessage,
      quote: null,
    });
  }

  let item: CatalogItem;
  try {
    item = await client.catalog.getItemById(item_id);
  } catch (error) {
    if (error instanceof IkedaApiError && error.status === 404) {
      return jsonResponse(
        {
          ok: false,
          mode: 'live',
          coupon_applied: false,
          coupon_code: null,
          error: 'NOT_FOUND',
          message: 'El servicio seleccionado no está disponible.',
          quote: null,
        },
        404,
      );
    }

    return jsonResponse({
      ok: true,
      mode: 'fallback',
      coupon_applied: false,
      coupon_code: null,
      message: fallbackMessage,
      quote: null,
    });
  }

  const authoritative = resolveAuthoritativePrice(item, variant_id);
  if (!authoritative) {
    return jsonResponse(
      {
        ok: false,
        mode: 'live',
        coupon_applied: false,
        coupon_code: null,
        error: 'NOT_FOUND',
        message: 'El servicio o variante seleccionado no está disponible.',
        quote: null,
      },
      404,
    );
  }

  const baseSubtotal = authoritative.unitPrice * quantity;
  const baseQuote: PublicOfferQuoteData = {
    item_id: item.id,
    variant_id: authoritative.variantId,
    quantity,
    unit_price: authoritative.unitPrice,
    currency: authoritative.currency,
    subtotal: baseSubtotal,
    discount_total: 0,
    final_total: baseSubtotal,
    schedule_at,
    applied_offers: [],
  };

  try {
    const evaluation = await client.offers.evaluate({
      lines: [
        {
          item_id: item.id,
          variant_id: authoritative.variantId,
          category_id: item.category_id ?? null,
          unit_price: authoritative.unitPrice,
          quantity,
          currency: authoritative.currency,
        },
      ],
      coupon_code,
      schedule_at,
    });

    const couponApplied = Boolean(coupon_code && evaluation.coupon_status === 'APPLIED');
    const couponRejected = Boolean(coupon_code && evaluation.coupon_status !== 'APPLIED');

    return jsonResponse({
      ok: true,
      mode: 'live',
      coupon_applied: couponApplied,
      coupon_code: couponApplied ? coupon_code : null,
      ...(couponApplied
        ? { message: 'Código de descuento aplicado.' }
        : couponRejected
          ? { message: rejectedMessage }
          : {}),
      quote: {
        item_id: item.id,
        variant_id: authoritative.variantId,
        quantity,
        unit_price: authoritative.unitPrice,
        currency: evaluation.currency || authoritative.currency,
        subtotal: evaluation.subtotal,
        discount_total: evaluation.discount_total,
        final_total: evaluation.final_total,
        schedule_at: evaluation.schedule_at ?? schedule_at,
        applied_offers: mapAppliedOffers(evaluation),
      },
    });
  } catch (error) {
    if (isModuleDisabledError(error)) {
      return jsonResponse({
        ok: true,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        message: fallbackMessage,
        quote: baseQuote,
      });
    }

    return jsonResponse({
      ok: true,
      mode: 'fallback',
      coupon_applied: false,
      coupon_code: null,
      message: fallbackMessage,
      quote: baseQuote,
    });
  }
}
