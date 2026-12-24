import { describe, expect, it } from 'vitest';
import type { PublicActiveOffer } from '@ikedadev/sdk';
import {
  computeOfferDiscountForAmount,
  createDemoPublicOffers,
  evaluateServiceOffersAt,
  formatMoneyAmount,
  formatOfferBadgeShortLabel,
  getServiceCardOfferBadge,
  isOfferTargetingService,
  isPublicDirectOffer,
  resolveCatalogItemOffer,
} from '../src/offers.js';

const NOW = new Date('2026-12-08T15:00:00-03:00');

function makeOffer(overrides: Partial<PublicActiveOffer> = {}): PublicActiveOffer {
  return {
    id: 'offer-1',
    name: 'Promo General',
    description: null,
    discount_type: 'PERCENTAGE_BPS',
    discount_value: 1000, // 10%
    currency: 'CLP',
    min_subtotal_amount: 0,
    max_discount_amount: null,
    starts_at: '2026-01-01T00:00:00Z',
    ends_at: '2027-01-01T00:00:00Z',
    priority: 10,
    is_stackable: false,
    conditions_version: 1,
    updated_at: '2026-01-01T00:00:00Z',
    conditions: {},
    targets: [{ id: 't-all', scope_type: 'ALL', target_id: null }],
    ...overrides,
  };
}

describe('astro-kit/offers', () => {
  it('resuelve promoción automática con badge corto, precio tachado y final en CatalogItemView (snake_case)', () => {
    const item = {
      id: 'svc-1',
      base_price: 25_000,
      currency: 'CLP',
      category_id: 'cat-wellness',
    };
    const offer = makeOffer({
      id: 'offer-auto',
      name: 'Tarifa Preferencial',
      discount_type: 'PERCENTAGE_BPS',
      discount_value: 1000,
      targets: [{ id: 't-item', scope_type: 'ITEM', target_id: 'svc-1' }],
    });

    const result = resolveCatalogItemOffer(item, [offer], NOW, 'es-CL');
    expect(result).toEqual({
      kind: 'automatic',
      offerId: 'offer-auto',
      offerName: 'Tarifa Preferencial',
      badgeLabel: '10% OFF',
      discountLabel: '10% dcto',
      discountAmount: 2_500,
      basePrice: 25_000,
      finalPrice: 22_500,
      currency: 'CLP',
    });
  });

  it('soporta descuento de monto fijo con etiqueta -$5.000 y max_discount_amount', () => {
    const fixedOffer = makeOffer({
      id: 'offer-fixed',
      name: 'Bono Fijo',
      discount_type: 'FIXED_AMOUNT',
      discount_value: 5_000,
    });

    expect(formatOfferBadgeShortLabel(fixedOffer, 'es-CL')).toBe('-$5.000');

    const cappedOffer = makeOffer({
      id: 'offer-capped',
      discount_type: 'PERCENTAGE_BPS',
      discount_value: 5000, // 50%
      max_discount_amount: 4_000,
    });
    expect(computeOfferDiscountForAmount(20_000, cappedOffer)).toBe(4_000);
  });

  it('resuelve Happy Hour sin rebajar precio base y prioriza automática sobre Happy Hour en tarjetas', () => {
    const item = { id: 'svc-1', basePrice: 30_000, currency: 'CLP' };
    const happyHour = makeOffer({
      id: 'offer-hh',
      name: 'Mañanas Preferenciales',
      discount_value: 1500, // 15%
      priority: 5,
      conditions: {
        schedule: {
          timezone: 'America/Santiago',
          windows: [{ days: [1, 2, 3, 4, 5], start: '10:00', end: '13:00' }],
        },
      },
    });
    const autoOffer = makeOffer({
      id: 'offer-auto',
      name: 'Tarifa Preferencial',
      discount_value: 1000, // 10%
      priority: 20,
    });

    const onlyHH = resolveCatalogItemOffer(item, [happyHour], NOW);
    expect(onlyHH).toEqual({
      kind: 'happy_hour',
      offerId: 'offer-hh',
      offerName: 'Mañanas Preferenciales',
      badgeLabel: '15% OFF',
      discountLabel: '15% dcto',
      scheduleLabel: 'Lun a Vie 10:00–13:00',
      basePrice: 30_000,
      currency: 'CLP',
    });

    // When both automatic and Happy Hour exist, card shows the direct automatic discount
    const both = resolveCatalogItemOffer(item, [happyHour, autoOffer], NOW);
    expect(both?.kind).toBe('automatic');
    if (both?.kind === 'automatic') {
      expect(both.finalPrice).toBe(27_000);
    }
  });

  it('soporta targeting por ALL, ITEM, CATEGORY y VARIANT', () => {
    const byCat = makeOffer({
      targets: [{ id: 't-cat', scope_type: 'CATEGORY', target_id: 'CAT-A' }],
    });
    const byVariant = makeOffer({
      targets: [{ id: 't-var', scope_type: 'VARIANT', target_id: 'VAR-9' }],
    });

    expect(isOfferTargetingService(byCat, { id: '1', category_id: 'cat-a' })).toBe(true);
    expect(isOfferTargetingService(byCat, { id: '1', categoryId: 'cat-b' })).toBe(false);
    expect(isOfferTargetingService(byVariant, { id: '1', variantId: 'var-9' })).toBe(true);
    expect(isOfferTargetingService(byVariant, { id: '1', variant_id: 'var-2' })).toBe(false);
  });

  it('excluye defensivamente ofertas de tipo COUPON o con code de tarjetas y evaluación directa', () => {
    const couponLike = {
      ...makeOffer({ id: 'offer-coupon', discount_value: 5000 }),
      offer_type: 'COUPON',
      code: 'DEMO',
    } as unknown as PublicActiveOffer;

    const codedLike = {
      ...makeOffer({ id: 'offer-coded', discount_value: 3000 }),
      code: 'SECRET15',
    } as unknown as PublicActiveOffer;

    expect(isPublicDirectOffer(couponLike)).toBe(false);
    expect(isPublicDirectOffer(codedLike)).toBe(false);

    const item = { id: 'svc-1', basePrice: 20_000, currency: 'CLP' };
    expect(resolveCatalogItemOffer(item, [couponLike, codedLike], NOW)).toBeNull();
    expect(getServiceCardOfferBadge(item, [couponLike, codedLike], NOW)).toBeNull();
    expect(evaluateServiceOffersAt(item, [couponLike, codedLike], { now: NOW }).appliedOffer).toBeNull();
  });

  it('respeta vigencia (starts_at / ends_at), moneda y min_subtotal_amount', () => {
    const item = { id: 'svc-1', basePrice: 10_000, currency: 'CLP' };
    const expired = makeOffer({ ends_at: '2026-06-01T00:00:00Z' });
    const future = makeOffer({ starts_at: '2027-06-01T00:00:00Z' });
    const wrongCurrency = makeOffer({ currency: 'USD' });
    const highMin = makeOffer({ min_subtotal_amount: 50_000 });

    expect(
      resolveCatalogItemOffer(item, [expired, future, wrongCurrency, highMin], NOW),
    ).toBeNull();
  });

  it('formatea montos multi-moneda (CLP sin código duplicado, USD y EUR)', () => {
    expect(formatMoneyAmount(25_000, 'CLP', 'es-CL')).toBe('$25.000');
    expect(formatMoneyAmount(50, 'USD', 'en-US')).toContain('50');
    expect(formatMoneyAmount(40, 'EUR', 'es-ES')).toContain('40');
  });

  it('createDemoPublicOffers genera 10% automático en primer ítem y Happy Hour restringible a servicios', () => {
    const services = [
      { id: 'demo-svc-1', currency: 'CLP' },
      { id: 'demo-svc-2', currency: 'CLP' },
    ];
    const demoOffers = createDemoPublicOffers({
      items: services,
      timezone: 'America/Santiago',
      happyHourTargetScope: 'ITEMS',
    });

    expect(demoOffers).toHaveLength(2);
    const svc1Offer = resolveCatalogItemOffer(
      { id: 'demo-svc-1', base_price: 22_000, currency: 'CLP' },
      demoOffers,
      NOW,
    );
    expect(svc1Offer?.kind).toBe('automatic');
    if (svc1Offer?.kind === 'automatic') {
      expect(svc1Offer.badgeLabel).toBe('10% OFF');
      expect(svc1Offer.finalPrice).toBe(19_800);
    }

    const svc2Offer = resolveCatalogItemOffer(
      { id: 'demo-svc-2', base_price: 18_000, currency: 'CLP' },
      demoOffers,
      NOW,
    );
    expect(svc2Offer?.kind).toBe('happy_hour');
    if (svc2Offer?.kind === 'happy_hour') {
      expect(svc2Offer.badgeLabel).toBe('15% OFF');
    }

    // Retail product should NOT match Happy Hour when happyHourTargetScope is 'ITEMS'
    const productOffer = resolveCatalogItemOffer(
      { id: 'demo-prod-1', base_price: 12_990, currency: 'CLP' },
      demoOffers,
      NOW,
    );
    expect(productOffer).toBeNull();
  });
});
