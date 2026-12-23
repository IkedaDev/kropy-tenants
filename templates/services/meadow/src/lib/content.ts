import { sanitizeSafeUrl, type SiteSectionsMap } from '@kropy/astro-kit';
import { blueprint } from '../blueprint';

export type MeadowTone = 'mint' | 'coral' | 'sky' | 'amber';

export interface MeadowHero {
  brandName: string;
  brandTagline: string;
  kicker: string;
  headlinePrefix: string;
  headlineAccent: string;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  heroImage: string | null;
  heroImageAlt: string;
}

export interface MeadowHighlightItem {
  iconKey: string;
  title: string;
  description: string;
  tone: MeadowTone;
}

export interface MeadowAboutBullet {
  label: string;
  tone: MeadowTone;
}

export interface MeadowAbout {
  eyebrow: string;
  titlePrefix: string;
  titleAccent: string;
  body: string;
  imageUrl: string | null;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  highlights: MeadowAboutBullet[];
}

export interface MeadowServiceItem {
  id: string;
  iconKey: string;
  title: string;
  description: string;
  durationMinutes?: number;
  durationLabel: string;
  priceLabel: string;
  basePrice?: number;
  currency?: string;
  categoryId?: string | null;
  tone: MeadowTone;
}

export interface MeadowServicesIntro {
  eyebrow: string;
  title: string;
  subtitle: string;
  fallbackItems: MeadowServiceItem[];
}

export interface MeadowCatalogIntro {
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface MeadowBookingBanner {
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
  imageAlt: string;
  slotDurationMinutes: number;
  calendarId: string | null;
}

export interface MeadowTestimonialItem {
  quote: string;
  author: string;
  role: string;
  rating: number;
}

export interface MeadowTestimonials {
  eyebrow: string;
  title: string;
  items: MeadowTestimonialItem[];
}

export interface MeadowHoursRow {
  days: string;
  schedule: string;
}

export interface MeadowSocialLink {
  platform: string;
  label: string;
  url: string;
}

export interface MeadowContact {
  title: string;
  description: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  hours: MeadowHoursRow[];
  socialLinks: MeadowSocialLink[];
}

export interface MeadowContent {
  hero: MeadowHero;
  highlights: MeadowHighlightItem[];
  about: MeadowAbout | null;
  servicesIntro: MeadowServicesIntro;
  catalogIntro: MeadowCatalogIntro;
  bookingBanner: MeadowBookingBanner | null;
  testimonials: MeadowTestimonials | null;
  contact: MeadowContact | null;
}

export interface ExtractMeadowOptions {
  allowHttpUrls?: boolean;
}

const VALID_TONES = new Set<MeadowTone>(['mint', 'coral', 'sky', 'amber']);
const TONE_CYCLE: MeadowTone[] = ['mint', 'coral', 'amber', 'sky'];

function readString(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function readTone(value: unknown, index: number): MeadowTone {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase() as MeadowTone;
    if (VALID_TONES.has(normalized)) return normalized;
  }
  return TONE_CYCLE[index % TONE_CYCLE.length] ?? 'mint';
}

function readHref(value: unknown, fallback: string, allowHttp: boolean): string {
  const raw = readString(value, '');
  if (!raw) return fallback;
  if (raw.startsWith('#') || raw.startsWith('/')) return raw;
  const safe = sanitizeSafeUrl(raw, { allowHttp, allowRelative: true });
  return safe ?? fallback;
}

function readImageUrl(value: unknown, allowHttp: boolean): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return sanitizeSafeUrl(value, { allowHttp, allowRelative: true });
}

function getBlueprintDefault(sectionKey: string): Record<string, unknown> {
  const found = blueprint.sections.find((s) => s.section_key === sectionKey);
  return (found?.content ?? {}) as Record<string, unknown>;
}

export function extractMeadowContent(
  sections: SiteSectionsMap,
  options: ExtractMeadowOptions = {},
): MeadowContent {
  const allowHttp = options.allowHttpUrls === true;

  // 1. Hero
  const heroDef = getBlueprintDefault('hero');
  const heroRaw = (sections.hero?.content ?? heroDef) as Record<string, unknown>;
  const hero: MeadowHero = {
    brandName: readString(heroRaw.brand_name, readString(heroDef.brand_name, 'Clínica Brisa')),
    brandTagline: readString(heroRaw.brand_tagline, ''),
    kicker: readString(heroRaw.kicker, ''),
    headlinePrefix: readString(heroRaw.headline_prefix, readString(heroDef.headline_prefix, 'Cuidado profesional')),
    headlineAccent: readString(heroRaw.headline_accent, ''),
    subtitle: readString(heroRaw.subtitle, ''),
    primaryCtaLabel: readString(heroRaw.primary_cta_label, ''),
    primaryCtaHref: readHref(heroRaw.primary_cta_href, '/agendar/', allowHttp),
    secondaryCtaLabel: readString(heroRaw.secondary_cta_label, ''),
    secondaryCtaHref: readHref(heroRaw.secondary_cta_href, '#servicios', allowHttp),
    heroImage: readImageUrl(heroRaw.hero_image, allowHttp),
    heroImageAlt: readString(heroRaw.hero_image_alt, 'Portada principal'),
  };

  // 2. Highlights (4 floating pillar cards)
  const highlightsRaw = sections.highlights?.content as Record<string, unknown> | undefined;
  const highlightsList = Array.isArray(highlightsRaw?.items) ? highlightsRaw.items : [];
  const highlights: MeadowHighlightItem[] = highlightsList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      iconKey: readString(item.icon_key, 'stethoscope').toLowerCase(),
      title: readString(item.title, ''),
      description: readString(item.description, ''),
      tone: readTone(item.tone, idx),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 4);

  // 3. About
  const aboutRaw = sections.about?.content as Record<string, unknown> | undefined;
  const aboutTitlePrefix = readString(aboutRaw?.title_prefix, '');
  const aboutBody = readString(aboutRaw?.body, '');
  const aboutBulletsRaw = Array.isArray(aboutRaw?.highlights) ? aboutRaw.highlights : [];
  const aboutBullets: MeadowAboutBullet[] = aboutBulletsRaw
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
    .map((b, idx) => ({
      label: readString(b.label, ''),
      tone: readTone(b.tone, idx),
    }))
    .filter((b) => b.label.length > 0);

  const about: MeadowAbout | null =
    aboutRaw && (aboutTitlePrefix || aboutBody)
      ? {
          eyebrow: readString(aboutRaw.eyebrow, 'Sobre nosotros'),
          titlePrefix: aboutTitlePrefix,
          titleAccent: readString(aboutRaw.title_accent, ''),
          body: aboutBody,
          imageUrl: readImageUrl(aboutRaw.image_url, allowHttp),
          imageAlt: readString(aboutRaw.image_alt, 'Nuestro equipo'),
          ctaLabel: readString(aboutRaw.cta_label, ''),
          ctaHref: readHref(aboutRaw.cta_href, '#contacto', allowHttp),
          highlights: aboutBullets,
        }
      : null;

  // 4. Services Intro & fallback items
  const servicesDef = getBlueprintDefault('services_intro');
  const servicesRaw = (sections.services_intro?.content ?? {}) as Record<string, unknown>;
  const rawFallbackItems = Array.isArray(servicesRaw.fallback_items)
    ? servicesRaw.fallback_items
    : [];
  const fallbackItems: MeadowServiceItem[] = rawFallbackItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: `svc-fallback-${idx + 1}`,
      iconKey: readString(item.icon_key, 'heart').toLowerCase(),
      title: readString(item.title, ''),
      description: readString(item.description, ''),
      durationLabel: readString(item.duration_label, ''),
      priceLabel: readString(item.price_label, ''),
      tone: readTone(item.tone, idx),
    }))
    .filter((item) => item.title.length > 0);

  const servicesIntro: MeadowServicesIntro = {
    eyebrow: readString(servicesRaw.eyebrow, readString(servicesDef.eyebrow, 'Nuestros servicios')),
    title: readString(servicesRaw.title, readString(servicesDef.title, 'Cómo podemos ayudarte')),
    subtitle: readString(servicesRaw.subtitle, ''),
    fallbackItems,
  };

  // 5. Catalog Intro
  const catalogDef = getBlueprintDefault('catalog_intro');
  const catalogRaw = (sections.catalog_intro?.content ?? {}) as Record<string, unknown>;
  const catalogIntro: MeadowCatalogIntro = {
    eyebrow: readString(catalogRaw.eyebrow, readString(catalogDef.eyebrow, 'Catálogo')),
    title: readString(catalogRaw.title, readString(catalogDef.title, 'Productos recomendados')),
    subtitle: readString(catalogRaw.subtitle, ''),
    ctaLabel: readString(catalogRaw.cta_label, ''),
    ctaHref: readHref(catalogRaw.cta_href, '#contacto', allowHttp),
  };

  // 6. Booking Banner
  const bookingRaw = sections.booking_banner?.content as Record<string, unknown> | undefined;
  const bookingTitle = readString(bookingRaw?.title, '');
  const bookingBanner: MeadowBookingBanner | null =
    bookingRaw && bookingTitle
      ? {
          eyebrow: readString(bookingRaw.eyebrow, 'Agenda en línea'),
          title: bookingTitle,
          description: readString(bookingRaw.description, ''),
          ctaLabel: readString(bookingRaw.cta_label, 'Agendar hora'),
          ctaHref: readHref(bookingRaw.cta_href, '/agendar/', allowHttp),
          imageUrl: readImageUrl(bookingRaw.image_url, allowHttp),
          imageAlt: readString(bookingRaw.image_alt, bookingTitle),
          slotDurationMinutes: Math.min(
            240,
            Math.max(10, Math.round(readNumber(bookingRaw.slot_duration_minutes, 30))),
          ),
          calendarId: readString(bookingRaw.calendar_id, '') || null,
        }
      : null;

  // 7. Testimonials
  const testimonialsRaw = sections.testimonials?.content as Record<string, unknown> | undefined;
  const rawTestimonials = Array.isArray(testimonialsRaw?.items) ? testimonialsRaw.items : [];
  const testimonialItems: MeadowTestimonialItem[] = rawTestimonials
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      quote: readString(item.quote, ''),
      author: readString(item.author, ''),
      role: readString(item.role, ''),
      rating: Math.min(5, Math.max(1, Math.round(readNumber(item.rating, 5)))),
    }))
    .filter((item) => item.quote.length > 0 && item.author.length > 0);

  const testimonials: MeadowTestimonials | null =
    testimonialsRaw && testimonialItems.length > 0
      ? {
          eyebrow: readString(testimonialsRaw.eyebrow, 'Testimonios'),
          title: readString(testimonialsRaw.title, 'Lo que dicen nuestros clientes'),
          items: testimonialItems,
        }
      : null;

  // 8. Contact
  const contactRaw = sections.contact?.content as Record<string, unknown> | undefined;
  const rawHours = Array.isArray(contactRaw?.hours) ? contactRaw.hours : [];
  const hours: MeadowHoursRow[] = rawHours
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => ({
      days: readString(h.days, ''),
      schedule: readString(h.schedule, ''),
    }))
    .filter((h) => h.days.length > 0 && h.schedule.length > 0);

  const rawSocial = Array.isArray(contactRaw?.social_links) ? contactRaw.social_links : [];
  const socialLinks: MeadowSocialLink[] = [];
  for (const s of rawSocial) {
    if (!s || typeof s !== 'object') continue;
    const rec = s as Record<string, unknown>;
    const safeUrl = sanitizeSafeUrl(typeof rec.url === 'string' ? rec.url : null, {
      allowHttp,
      allowRelative: false,
    });
    const label = readString(rec.label, '');
    if (!safeUrl || !label) continue;
    socialLinks.push({
      platform: readString(rec.platform, label.toLowerCase()).toLowerCase(),
      label,
      url: safeUrl,
    });
  }

  const contact: MeadowContact | null = contactRaw
    ? {
        title: readString(contactRaw.title, 'Contacto'),
        description: readString(contactRaw.description, ''),
        address: readString(contactRaw.address, ''),
        phone: readString(contactRaw.phone, ''),
        whatsappNumber: readString(contactRaw.whatsapp_number, '').replace(/\D+/g, ''),
        email: readString(contactRaw.email, ''),
        hours,
        socialLinks,
      }
    : null;

  return {
    hero,
    highlights,
    about,
    servicesIntro,
    catalogIntro,
    bookingBanner,
    testimonials,
    contact,
  };
}
