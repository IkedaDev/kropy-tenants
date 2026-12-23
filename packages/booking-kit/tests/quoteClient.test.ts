import { describe, expect, it, vi } from 'vitest';
import { requestOfferQuote } from '../src/core/quoteClient.js';

describe('quoteClient', () => {
  it('envía lines multi-servicio y schedule_at en el body', async () => {
    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body));
      expect(parsed.lines).toEqual([
        { item_id: 'svc-1', quantity: 2 },
        { item_id: 'svc-2', quantity: 1 },
      ]);
      expect(parsed.schedule_at).toBe('2026-12-08T10:00:00-03:00');
      expect(parsed.coupon_code).toBe('PROMO15');

      return new Response(
        JSON.stringify({
          ok: true,
          mode: 'live',
          coupon_applied: true,
          coupon_code: 'PROMO15',
          quote: {
            item_id: 'svc-1',
            variant_id: null,
            quantity: 3,
            unit_price: 20_000,
            currency: 'CLP',
            subtotal: 60_000,
            discount_total: 9_000,
            final_total: 51_000,
            schedule_at: '2026-12-08T10:00:00-03:00',
            applied_offers: [],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof globalThis.fetch;

    const result = await requestOfferQuote(
      {
        lines: [
          { item_id: 'svc-1', quantity: 2 },
          { item_id: 'svc-2', quantity: 1 },
        ],
        schedule_at: '2026-12-08T10:00:00-03:00',
        coupon_code: ' promo15 ',
      },
      { endpointUrl: '/api/offers/quote', fetchImpl: mockFetch },
    );

    expect(result.mode).toBe('live');
    expect(result.coupon_applied).toBe(true);
    expect(result.quote?.final_total).toBe(51_000);
  });

  it('degrada limpio a mode: fallback ante 403 MODULE_DISABLED', async () => {
    const mockFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ code: 'MODULE_DISABLED' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
    ) as unknown as typeof globalThis.fetch;

    const result = await requestOfferQuote(
      { item_id: 'svc-1', coupon_code: 'TEST' },
      {
        endpointUrl: '/api/offers/quote',
        fallbackMessage: 'Fallback neutro',
        fetchImpl: mockFetch,
      },
    );

    expect(result).toEqual({
      ok: true,
      mode: 'fallback',
      coupon_applied: false,
      coupon_code: null,
      message: 'Fallback neutro',
      quote: null,
    });
  });

  it('propaga AbortError cuando la solicitud es cancelada', async () => {
    const mockFetch = vi.fn(async () => {
      throw new DOMException('Aborted', 'AbortError');
    }) as unknown as typeof globalThis.fetch;

    await expect(
      requestOfferQuote(
        { item_id: 'svc-1', coupon_code: 'TEST' },
        { endpointUrl: '/api/offers/quote', fetchImpl: mockFetch },
      ),
    ).rejects.toThrow('Aborted');
  });
});
