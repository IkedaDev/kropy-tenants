/**
 * Pure public offer helpers re-exported from `@kropy/astro-kit/offers`
 * (client-safe subpath, zero server runtime imports, zero duplication).
 */
export {
  computeOfferDiscountForAmount,
  createDemoPublicOffers,
  evaluateServiceOffersAt,
  formatMoneyAmount,
  formatOfferBadgeShortLabel,
  formatOfferDiscountLabel,
  formatOfferScheduleLabel,
  getServiceCardOfferBadge,
  hasOfferSchedule,
  isOfferCurrentlyValid,
  isOfferScheduleActiveAt,
  isOfferTargetingService,
  isPublicDirectOffer,
  resolveCatalogItemOffer,
  type CatalogItemOfferPresentation,
  type DemoPublicOffersOptions,
  type EvaluatedServiceOffer,
  type OfferEvaluableItem,
  type OfferTargetableItem,
  type ServiceCardOfferBadge,
} from '@kropy/astro-kit/offers';
