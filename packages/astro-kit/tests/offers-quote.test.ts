import { describe, expect, it, vi } from 'vitest';
import {
  IkedaApiError,
  type CatalogItem,
  type CouponStatus,
  type IkedaClient,
  type OfferEvaluationResult,
} from '@ikedadev/sdk';
import {
  NEUTRAL_COUPON_REJECTED_MESSAGE,
  handlePublicOfferQuote,
  type PublicOfferQuoteResponse,
} from '../src/offers-quote.js';

const ITEM_UUID = '11111111-1111-4111-8111-111111111111';
const CATEGORY_UUID = '22222222-2222-4222-8222-222222222222';
const OFFER_UUID = '33333333-3333-4333-8333-333333333333';

const SAMPLE_SERVICE = {
  id: ITEM_UUID,
  tenant_id: '44444444-4444-4444-8444-444444444444',
  category_id: CATEGORY_UUID,
  item_type: 'SERVICE',
  name: 'Masaje Descontracturante',
  description: 'Masaje terapéutico de 60 minutos',
  base_price: 35000,
  currency: 'CLP',
  is_active: true,
  duration_minutes: 60,
  image_url: null,
  gallery_urls: [],
  metadata: {},
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as unknown as CatalogItem;

function makePostRequest(body: unknown): Request {
  return new Request('https://temucomasajes.cl/api/offers/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeMockClient(overrides: {
  getItemById?: ReturnType<typeof vi.fn>;
  evaluate?: ReturnType<typeof vi.fn>;
}): IkedaClient {
  return {
    catalog: {
      getItemById: overrides.getItemById ?? vi.fn().mockResolvedValue(SAMPLE_SERVICE),
    },
    offers: {
      evaluate: overrides.evaluate ?? vi.fn(),
    },
  } as unknown as IkedaClient;
}

describe('handlePublicOfferQuote', () => {
  it('uses authoritative catalog price, sends schedule_at (never at), and sets security headers', async () => {
    const evaluation: OfferEvaluationResult = {
      currency: 'CLP',
      subtotal: 35000,
      discount_total: 5250,
      final_total: 29750,
      evaluated_at: '2026-12-22T19:00:00Z',
      schedule_at: '2026-12-23T12:00:00.000Z',
      coupon_status: 'APPLIED',
      applied_offers: [
        {
          offer_id: OFFER_UUID,
          offer_type: 'COUPON',
          name: 'Bienvenida 15%',
          code: 'ANAMI15',
          discount_type: 'PERCENTAGE_BPS',
          discount_value: 1500,
          discount_amount: 5250,
          priority: 10,
          is_stackable: false,
        },
      ],
      lines: [],
    };

    const evaluateSpy = vi.fn().mockResolvedValue(evaluation);
    const client = makeMockClient({ evaluate: evaluateSpy });

    // Attacker tries to inject unit_price: 100 and lower-case coupon with spaces
    const req = makePostRequest({
      item_id: ITEM_UUID,
      quantity: 1,
      unit_price: 100,
      schedule_at: '2026-12-23T09:00:00-03:00',
      coupon_code: '  anami15  ',
    });

    const res = await handlePublicOfferQuote(client, req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    expect(evaluateSpy).toHaveBeenCalledTimes(1);
    const callArg = evaluateSpy.mock.calls[0]?.[0];
    expect(callArg).toBeDefined();
    expect(callArg.lines).toEqual([
      {
        item_id: ITEM_UUID,
        variant_id: null,
        category_id: CATEGORY_UUID,
        unit_price: 35000, // Authoritative catalog price, never 100
        quantity: 1,
        currency: 'CLP',
      },
    ]);
    expect(callArg.coupon_code).toBe('ANAMI15');
    expect(callArg.schedule_at).toBe('2026-12-23T12:00:00.000Z');
    expect(callArg).not.toHaveProperty('at');

    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.ok).toBe(true);
    expect(payload.mode).toBe('live');
    expect(payload.coupon_applied).toBe(true);
    expect(payload.coupon_code).toBe('ANAMI15');
    expect(payload.quote?.final_total).toBe(29750);
    expect(payload.quote?.discount_total).toBe(5250);
  });

  it.each<CouponStatus>([
    'NOT_FOUND',
    'INACTIVE',
    'EXPIRED',
    'NOT_STARTED',
    'LIMIT_REACHED',
    'MIN_SUBTOTAL_NOT_MET',
    'SCHEDULE_MISMATCH',
    'NO_ELIGIBLE_ITEMS',
    'CLIENT_REQUIRED',
    'CURRENCY_MISMATCH',
    'NOT_SELECTED',
  ])('returns identical neutral anti-enumeration message for coupon status %s', async (status) => {
    const evaluation: OfferEvaluationResult = {
      currency: 'CLP',
      subtotal: 35000,
      discount_total: 0,
      final_total: 35000,
      evaluated_at: '2026-12-22T19:00:00Z',
      schedule_at: '2026-12-22T19:00:00Z',
      coupon_status: status,
      applied_offers: [],
      lines: [],
    };

    const client = makeMockClient({ evaluate: vi.fn().mockResolvedValue(evaluation) });
    const res = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, coupon_code: 'SECRET123' }),
    );

    expect(res.status).toBe(200);
    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.ok).toBe(true);
    expect(payload.coupon_applied).toBe(false);
    expect(payload.coupon_code).toBeNull();
    expect(payload.message).toBe(NEUTRAL_COUPON_REJECTED_MESSAGE);
    expect(JSON.stringify(payload)).not.toContain(status);
  });

  it('degrades cleanly to fallback mode on 403 MODULE_DISABLED with base catalog price', async () => {
    const err403 = new IkedaApiError({
      status: 403,
      code: 'MODULE_DISABLED',
      message: 'Offers module disabled',
    });
    const client = makeMockClient({ evaluate: vi.fn().mockRejectedValue(err403) });

    const res = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, quantity: 2, coupon_code: 'VIP' }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.ok).toBe(true);
    expect(payload.mode).toBe('fallback');
    expect(payload.coupon_applied).toBe(false);
    expect(payload.quote?.subtotal).toBe(70000);
    expect(payload.quote?.final_total).toBe(70000);
  });

  it('degrades cleanly to fallback mode when client is null (no runtime API key)', async () => {
    const res = await handlePublicOfferQuote(
      null,
      makePostRequest({ item_id: ITEM_UUID, coupon_code: 'TEST' }),
    );

    expect(res.status).toBe(200);
    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.ok).toBe(true);
    expect(payload.mode).toBe('fallback');
    expect(payload.quote).toBeNull();
  });

  it('rejects invalid UUID, out-of-range quantity, invalid schedule_at, and overly long coupon', async () => {
    const client = makeMockClient({});

    const badUuid = await handlePublicOfferQuote(client, makePostRequest({ item_id: 'not-a-uuid' }));
    expect(badUuid.status).toBe(400);

    const badQty = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, quantity: 25 }),
    );
    expect(badQty.status).toBe(400);

    const badSchedule = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, schedule_at: '2026-12-23 10:00' }),
    );
    expect(badSchedule.status).toBe(400);

    const longCoupon = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, coupon_code: 'A'.repeat(41) }),
    );
    expect(longCoupon.status).toBe(400);

    const getRes = await handlePublicOfferQuote(
      client,
      new Request('https://temucomasajes.cl/api/offers/quote', { method: 'GET' }),
    );
    expect(getRes.status).toBe(405);
  });

  it('evaluates multi-line carts in a single offers.evaluate call preserving category_id per line', async () => {
    const SECOND_ITEM_UUID = '55555555-5555-4555-8555-555555555555';
    const SECOND_CATEGORY_UUID = '66666666-6666-4666-8666-666666666666';

    const SECOND_SERVICE = {
      ...SAMPLE_SERVICE,
      id: SECOND_ITEM_UUID,
      category_id: SECOND_CATEGORY_UUID,
      name: 'Reflexología Podal',
      base_price: 25000,
    } as unknown as CatalogItem;

    const getItemById = vi.fn().mockImplementation(async (id: string) => {
      if (id === ITEM_UUID) return SAMPLE_SERVICE;
      if (id === SECOND_ITEM_UUID) return SECOND_SERVICE;
      throw new IkedaApiError({ status: 404, code: 'NOT_FOUND', message: 'Not found' });
    });

    const evaluateSpy = vi.fn().mockResolvedValue({
      currency: 'CLP',
      subtotal: 95000,
      discount_total: 10000,
      final_total: 85000,
      evaluated_at: '2026-12-22T19:00:00Z',
      schedule_at: '2026-12-23T12:00:00.000Z',
      coupon_status: 'APPLIED',
      applied_offers: [
        {
          offer_id: OFFER_UUID,
          offer_type: 'COUPON',
          name: 'Domicilio TEST',
          code: 'TEST',
          discount_type: 'FIXED_AMOUNT',
          discount_value: 10000,
          discount_amount: 10000,
          priority: 10,
          is_stackable: true,
        },
      ],
      lines: [],
    } satisfies OfferEvaluationResult);

    const client = makeMockClient({ getItemById, evaluate: evaluateSpy });

    const res = await handlePublicOfferQuote(
      client,
      makePostRequest({
        lines: [
          { item_id: ITEM_UUID, quantity: 2 },
          { item_id: SECOND_ITEM_UUID, quantity: 1 },
        ],
        schedule_at: '2026-12-23T09:00:00-03:00',
        coupon_code: 'test',
      }),
    );

    expect(res.status).toBe(200);
    expect(evaluateSpy).toHaveBeenCalledTimes(1);
    const callArg = evaluateSpy.mock.calls[0]?.[0];
    expect(callArg.lines).toEqual([
      {
        item_id: ITEM_UUID,
        variant_id: null,
        category_id: CATEGORY_UUID,
        unit_price: 35000,
        quantity: 2,
        currency: 'CLP',
      },
      {
        item_id: SECOND_ITEM_UUID,
        variant_id: null,
        category_id: SECOND_CATEGORY_UUID,
        unit_price: 25000,
        quantity: 1,
        currency: 'CLP',
      },
    ]);

    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.mode).toBe('live');
    expect(payload.coupon_applied).toBe(true);
    expect(payload.coupon_code).toBe('TEST');
    expect(payload.quote?.subtotal).toBe(95000);
    expect(payload.quote?.final_total).toBe(85000);
    expect(payload.quote?.quantity).toBe(3);
  });

  it('returns live neutral rejection (not fallback) when offers-api responds 422', async () => {
    const err422 = new IkedaApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Invalid coupon format',
    });
    const client = makeMockClient({ evaluate: vi.fn().mockRejectedValue(err422) });

    const res = await handlePublicOfferQuote(
      client,
      makePostRequest({ item_id: ITEM_UUID, coupon_code: '!!!' }),
    );

    expect(res.status).toBe(200);
    const payload = (await res.json()) as PublicOfferQuoteResponse;
    expect(payload.ok).toBe(true);
    expect(payload.mode).toBe('live');
    expect(payload.coupon_applied).toBe(false);
    expect(payload.coupon_code).toBeNull();
    expect(payload.message).toBe(NEUTRAL_COUPON_REJECTED_MESSAGE);
    expect(payload.quote?.subtotal).toBe(35000);
  });
});
