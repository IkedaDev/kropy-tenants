import { sanitizeSafeUrl, type SiteSectionsMap } from '@kropy/astro-kit';

export interface DarkroomHero {
  brandPrimary: string;
  brandSecondary: string | null;
  headline: string;
  subtitle: string | null;
  metaLeft1: string | null;
  metaLeft2: string | null;
  metaRight: string | null;
  metaLinkLabel: string | null;
  metaLinkHref: string | null;
  headerCtaLabel: string | null;
  headerCtaHref: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string;
}

export interface DarkroomPortfolioShowcase {
  title: string;
  leadText: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
}

export interface DarkroomOfferingItem {
  title: string;
  description: string;
  priceLabel?: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
}

export interface DarkroomOfferings {
  title: string;
  sideImageUrl: string | null;
  sideImageAlt: string;
  manifestoQuote: string | null;
  items: DarkroomOfferingItem[];
}

export interface DarkroomAbout {
  eyebrow: string | null;
  title: string;
  bio: string;
  location: string | null;
}

export interface DarkroomSocialLink {
  platform: string;
  label: string;
  url: string;
}

export interface DarkroomContact {
  title: string;
  subtitle: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  availabilityNote: string | null;
  socialLinks: DarkroomSocialLink[];
}

export interface DarkroomContent {
  hero: DarkroomHero;
  portfolioShowcase: DarkroomPortfolioShowcase | null;
  offerings: DarkroomOfferings | null;
  about: DarkroomAbout | null;
  contact: DarkroomContact | null;
}

export interface ExtractDarkroomOptions {
  allowHttpUrls?: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(obj: Record<string, unknown>, key: string): string | null {
  const raw = obj[key];
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function safeHref(raw: string | null, allowHttp: boolean): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  return sanitizeSafeUrl(trimmed, { allowHttp, allowRelative: true });
}

function safeImage(raw: string | null, allowHttp: boolean): string | null {
  if (!raw) return null;
  return sanitizeSafeUrl(raw, { allowHttp, allowRelative: true });
}

function extractHero(sections: SiteSectionsMap, allowHttp: boolean): DarkroomHero {
  const raw = asRecord(sections.hero?.content);
  const brandPrimary = readString(raw, 'brand_primary') ?? readString(raw, 'name') ?? 'Lumbre';
  const headline = readString(raw, 'headline') ?? 'Domina el arte de la fotografía';

  return {
    brandPrimary,
    brandSecondary: readString(raw, 'brand_secondary'),
    headline,
    subtitle: readString(raw, 'subtitle') ?? readString(raw, 'summary'),
    metaLeft1: readString(raw, 'meta_left_1'),
    metaLeft2: readString(raw, 'meta_left_2'),
    metaRight: readString(raw, 'meta_right'),
    metaLinkLabel: readString(raw, 'meta_link_label'),
    metaLinkHref: safeHref(readString(raw, 'meta_link_href'), allowHttp),
    headerCtaLabel: readString(raw, 'header_cta_label') ?? readString(raw, 'primary_cta_label'),
    headerCtaHref: safeHref(
      readString(raw, 'header_cta_href') ?? readString(raw, 'primary_cta_href'),
      allowHttp,
    ),
    coverImageUrl: safeImage(readString(raw, 'cover_image_url'), allowHttp),
    coverImageAlt: readString(raw, 'cover_image_alt') ?? `${brandPrimary} — portada`,
  };
}

function extractPortfolioShowcase(
  sections: SiteSectionsMap,
  allowHttp: boolean,
): DarkroomPortfolioShowcase | null {
  const sec = sections.portfolio_showcase;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  return {
    title: readString(raw, 'title') ?? sec.title,
    leadText: readString(raw, 'lead_text'),
    ctaLabel: readString(raw, 'cta_label'),
    ctaHref: safeHref(readString(raw, 'cta_href'), allowHttp),
  };
}

function extractOfferings(
  sections: SiteSectionsMap,
  allowHttp: boolean,
): DarkroomOfferings | null {
  const sec = sections.offerings ?? sections.services;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: DarkroomOfferingItem[] = rawItems
    .map((entry): DarkroomOfferingItem | null => {
      const rec = asRecord(entry);
      const title = readString(rec, 'title');
      if (!title) return null;
      return {
        title,
        description: readString(rec, 'description') ?? '',
        ctaLabel: readString(rec, 'cta_label') ?? 'Ver detalle',
        ctaHref: safeHref(readString(rec, 'cta_href'), allowHttp) ?? '#contacto',
      };
    })
    .filter((item): item is DarkroomOfferingItem => item !== null);

  return {
    title: readString(raw, 'title') ?? sec.title,
    sideImageUrl: safeImage(readString(raw, 'side_image_url'), allowHttp),
    sideImageAlt: readString(raw, 'side_image_alt') ?? sec.title,
    manifestoQuote: readString(raw, 'manifesto_quote'),
    items,
  };
}

function extractAbout(sections: SiteSectionsMap): DarkroomAbout | null {
  const sec = sections.about;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const title = readString(raw, 'title');
  const bio = readString(raw, 'bio') ?? readString(raw, 'statement');
  if (!title && !bio) return null;

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title: title ?? sec.title,
    bio: bio ?? '',
    location: readString(raw, 'location'),
  };
}

function extractContact(sections: SiteSectionsMap, allowHttp: boolean): DarkroomContact | null {
  const sec = sections.contact;
  if (!sec) return null;
  const raw = asRecord(sec.content);

  const rawSocial = Array.isArray(raw.social_links) ? raw.social_links : [];
  const socialLinks: DarkroomSocialLink[] = rawSocial
    .map((entry) => {
      const rec = asRecord(entry);
      const label = readString(rec, 'label');
      const url = sanitizeSafeUrl(readString(rec, 'url'), { allowHttp, allowRelative: false });
      if (!label || !url) return null;
      return {
        platform: (readString(rec, 'platform') ?? label).toLowerCase(),
        label,
        url,
      };
    })
    .filter((item): item is DarkroomSocialLink => item !== null);

  const email = readString(raw, 'email');
  const phone = readString(raw, 'phone');
  const location = readString(raw, 'location');
  const availabilityNote = readString(raw, 'availability_note');

  if (!email && !phone && !location && socialLinks.length === 0) {
    return null;
  }

  return {
    title: readString(raw, 'title') ?? sec.title,
    subtitle: readString(raw, 'subtitle'),
    email,
    phone,
    location,
    availabilityNote,
    socialLinks,
  };
}

export function extractDarkroomContent(
  sections: SiteSectionsMap,
  options: ExtractDarkroomOptions = {},
): DarkroomContent {
  const allowHttp = options.allowHttpUrls === true;
  return {
    hero: extractHero(sections, allowHttp),
    portfolioShowcase: extractPortfolioShowcase(sections, allowHttp),
    offerings: extractOfferings(sections, allowHttp),
    about: extractAbout(sections),
    contact: extractContact(sections, allowHttp),
  };
}
