export interface PublicQuoteLinePayload {
  item_id: string;
  variant_id?: string | null;
  quantity?: number;
}

export interface PublicQuoteRequestPayload {
  item_id?: string;
  quantity?: number;
  lines?: PublicQuoteLinePayload[];
  schedule_at?: string | null;
  coupon_code: string;
}

export interface PublicQuoteAppliedOffer {
  offer_id: string;
  offer_type: 'PROMOTION' | 'COUPON';
  name: string;
  code: string | null;
  discount_type: 'PERCENTAGE_BPS' | 'FIXED_AMOUNT';
  discount_value: number;
  discount_amount: number;
}

export interface PublicQuoteResult {
  ok: boolean;
  mode: 'live' | 'fallback';
  coupon_applied: boolean;
  coupon_code: string | null;
  message?: string;
  quote: {
    item_id: string;
    variant_id: string | null;
    quantity: number;
    unit_price: number;
    currency: string;
    subtotal: number;
    discount_total: number;
    final_total: number;
    schedule_at: string | null;
    applied_offers: PublicQuoteAppliedOffer[];
  } | null;
}

export interface RequestOfferQuoteOptions {
  endpointUrl: string;
  signal?: AbortSignal;
  fallbackMessage?: string;
  fetchImpl?: typeof globalThis.fetch;
}

const DEFAULT_FALLBACK_MESSAGE =
  'No fue posible validar el código en línea en este momento.';

/**
 * Invoca `POST <endpointUrl>` (ej. `/api/offers/quote`) exclusivamente cuando el usuario pulsa "Aplicar".
 * Degrada limpiamente a `mode: "fallback"` ante `403 MODULE_DISABLED`, respuestas no JSON o fallos de red.
 */
export async function requestOfferQuote(
  payload: PublicQuoteRequestPayload,
  options: RequestOfferQuoteOptions,
): Promise<PublicQuoteResult> {
  const fallbackMessage = options.fallbackMessage ?? DEFAULT_FALLBACK_MESSAGE;
  const fetchFn = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  try {
    const response = await fetchFn(options.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...(payload.lines && payload.lines.length > 0
          ? { lines: payload.lines }
          : {
              item_id: payload.item_id,
              quantity: payload.quantity ?? 1,
            }),
        ...(payload.schedule_at ? { schedule_at: payload.schedule_at } : {}),
        coupon_code: payload.coupon_code.trim().toUpperCase(),
      }),
      signal: options.signal,
    });

    // Módulo de ofertas deshabilitado (403 MODULE_DISABLED) o endpoint no disponible (404/5xx)
    if (response.status === 403 || response.status === 404 || response.status >= 500) {
      return {
        ok: true,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        message: fallbackMessage,
        quote: null,
      };
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: true,
        mode: 'fallback',
        coupon_applied: false,
        coupon_code: null,
        message: fallbackMessage,
        quote: null,
      };
    }

    const data = (await response.json()) as PublicQuoteResult;
    if (!response.ok) {
      return {
        ok: false,
        mode: data.mode ?? 'live',
        coupon_applied: false,
        coupon_code: null,
        message: data.message || fallbackMessage,
        quote: data.quote ?? null,
      };
    }

    return data;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    return {
      ok: true,
      mode: 'fallback',
      coupon_applied: false,
      coupon_code: null,
      message: fallbackMessage,
      quote: null,
    };
  }
}
