import { sanitizeSafeUrl, type SiteSectionsMap } from '@kropy/astro-kit';

export interface TerracottaHero {
  brandName: string;
  brandSubtitle: string | null;
  greeting: string | null;
  headlinePrefix: string;
  headlineAccent: string | null;
  summary: string | null;
  primaryCtaLabel: string | null;
  primaryCtaHref: string | null;
  secondaryCtaLabel: string | null;
  secondaryCtaHref: string | null;
  headerCtaLabel: string | null;
  headerCtaHref: string | null;
  heroImageUrl: string | null;
  heroImageAlt: string;
}

export interface TerracottaAboutHighlight {
  iconKey: string;
  label: string;
}

export interface TerracottaAbout {
  eyebrow: string | null;
  title: string;
  bio: string;
  portraitImageUrl: string | null;
  portraitImageAlt: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  highlights: TerracottaAboutHighlight[];
}

export interface TerracottaServiceItem {
  iconKey: string;
  title: string;
  description: string;
}

export interface TerracottaServices {
  eyebrow: string | null;
  title: string;
  items: TerracottaServiceItem[];
}

export interface TerracottaToolItem {
  code: string;
  name: string;
  tone: 'terracotta' | 'espresso' | 'ochre' | 'sage' | 'plum' | 'slate';
}

export interface TerracottaSkillItem {
  name: string;
  level: number;
}

export interface TerracottaToolkit {
  eyebrow: string | null;
  title: string;
  tools: TerracottaToolItem[];
  skills: TerracottaSkillItem[];
}

export interface TerracottaTestimonialItem {
  quote: string;
  authorName: string;
  authorRole: string | null;
  avatarUrl: string | null;
}

export interface TerracottaTestimonials {
  eyebrow: string | null;
  title: string;
  items: TerracottaTestimonialItem[];
}

export interface TerracottaCtaBanner {
  eyebrow: string | null;
  title: string;
  description: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  illustrationUrl: string | null;
  illustrationAlt: string;
}

export interface TerracottaSocialLink {
  label: string;
  platform: string;
  url: string;
}

export interface TerracottaContact {
  email: string | null;
  phone: string | null;
  location: string | null;
  copyrightText: string | null;
  socialLinks: TerracottaSocialLink[];
}

export interface TerracottaContent {
  hero: TerracottaHero;
  about: TerracottaAbout | null;
  services: TerracottaServices | null;
  toolkit: TerracottaToolkit | null;
  testimonials: TerracottaTestimonials | null;
  ctaBanner: TerracottaCtaBanner | null;
  contact: TerracottaContact | null;
}

export interface ExtractTerracottaOptions {
  allowHttpUrls?: boolean;
}

const VALID_TOOL_TONES = new Set<TerracottaToolItem['tone']>([
  'terracotta',
  'espresso',
  'ochre',
  'sage',
  'plum',
  'slate',
]);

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

function readNumber(obj: Record<string, unknown>, key: string): number | null {
  const raw = obj[key];
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function safeHref(raw: string | null, allowHttp: boolean): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  return sanitizeSafeUrl(trimmed, {
    allowHttp,
    allowRelative: true,
  });
}

function safeImage(raw: string | null, allowHttp: boolean): string | null {
  if (!raw) return null;
  return sanitizeSafeUrl(raw, { allowHttp, allowRelative: true });
}

function extractHero(sections: SiteSectionsMap, allowHttp: boolean): TerracottaHero {
  const raw = asRecord(sections.hero?.content);
  const brandName = readString(raw, 'brand_name') ?? 'Estudio';
  const headlinePrefix = readString(raw, 'headline_prefix') ?? 'Diseño visual con identidad';

  return {
    brandName,
    brandSubtitle: readString(raw, 'brand_subtitle'),
    greeting: readString(raw, 'greeting'),
    headlinePrefix,
    headlineAccent: readString(raw, 'headline_accent'),
    summary: readString(raw, 'summary'),
    primaryCtaLabel: readString(raw, 'primary_cta_label'),
    primaryCtaHref: safeHref(readString(raw, 'primary_cta_href'), allowHttp),
    secondaryCtaLabel: readString(raw, 'secondary_cta_label'),
    secondaryCtaHref: safeHref(readString(raw, 'secondary_cta_href'), allowHttp),
    headerCtaLabel: readString(raw, 'header_cta_label'),
    headerCtaHref: safeHref(readString(raw, 'header_cta_href'), allowHttp),
    heroImageUrl: safeImage(readString(raw, 'hero_image_url'), allowHttp),
    heroImageAlt: readString(raw, 'hero_image_alt') ?? `${brandName} — portada`,
  };
}

function extractAbout(sections: SiteSectionsMap, allowHttp: boolean): TerracottaAbout | null {
  const sec = sections.about;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const title = readString(raw, 'title');
  const bio = readString(raw, 'bio');
  if (!title && !bio) return null;

  const rawHighlights = Array.isArray(raw.highlights) ? raw.highlights : [];
  const highlights: TerracottaAboutHighlight[] = rawHighlights
    .map((entry) => {
      const rec = asRecord(entry);
      const label = readString(rec, 'label');
      if (!label) return null;
      return {
        iconKey: (readString(rec, 'icon_key') ?? 'spark').toLowerCase(),
        label,
      };
    })
    .filter((item): item is TerracottaAboutHighlight => item !== null);

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title: title ?? sec.title,
    bio: bio ?? '',
    portraitImageUrl: safeImage(readString(raw, 'portrait_image_url'), allowHttp),
    portraitImageAlt: readString(raw, 'portrait_image_alt') ?? title ?? 'Retrato',
    ctaLabel: readString(raw, 'cta_label'),
    ctaHref: safeHref(readString(raw, 'cta_href'), allowHttp),
    highlights,
  };
}

function extractServices(sections: SiteSectionsMap): TerracottaServices | null {
  const sec = sections.services;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: TerracottaServiceItem[] = rawItems
    .map((entry) => {
      const rec = asRecord(entry);
      const title = readString(rec, 'title');
      const description = readString(rec, 'description');
      if (!title) return null;
      return {
        iconKey: (readString(rec, 'icon_key') ?? 'brand').toLowerCase(),
        title,
        description: description ?? '',
      };
    })
    .filter((item): item is TerracottaServiceItem => item !== null);

  if (items.length === 0) return null;

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title: readString(raw, 'title') ?? sec.title,
    items,
  };
}

function extractToolkit(sections: SiteSectionsMap): TerracottaToolkit | null {
  const sec = sections.toolkit;
  if (!sec) return null;
  const raw = asRecord(sec.content);

  const rawTools = Array.isArray(raw.tools) ? raw.tools : [];
  const tools: TerracottaToolItem[] = rawTools
    .map((entry) => {
      const rec = asRecord(entry);
      const code = readString(rec, 'code');
      const name = readString(rec, 'name');
      if (!code || !name) return null;
      const rawTone = (readString(rec, 'tone') ?? 'terracotta').toLowerCase() as TerracottaToolItem['tone'];
      const tone = VALID_TOOL_TONES.has(rawTone) ? rawTone : 'terracotta';
      return { code: code.slice(0, 3), name, tone };
    })
    .filter((item): item is TerracottaToolItem => item !== null);

  const rawSkills = Array.isArray(raw.skills) ? raw.skills : [];
  const skills: TerracottaSkillItem[] = rawSkills
    .map((entry) => {
      const rec = asRecord(entry);
      const name = readString(rec, 'name');
      const level = readNumber(rec, 'level');
      if (!name || level === null) return null;
      return {
        name,
        level: Math.max(0, Math.min(100, Math.round(level))),
      };
    })
    .filter((item): item is TerracottaSkillItem => item !== null);

  if (tools.length === 0 && skills.length === 0) return null;

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title: readString(raw, 'title') ?? sec.title,
    tools,
    skills,
  };
}

function extractTestimonials(
  sections: SiteSectionsMap,
  allowHttp: boolean,
): TerracottaTestimonials | null {
  const sec = sections.testimonials;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: TerracottaTestimonialItem[] = rawItems
    .map((entry) => {
      const rec = asRecord(entry);
      const quote = readString(rec, 'quote');
      const authorName = readString(rec, 'author_name');
      if (!quote || !authorName) return null;
      return {
        quote,
        authorName,
        authorRole: readString(rec, 'author_role'),
        avatarUrl: safeImage(readString(rec, 'avatar_url'), allowHttp),
      };
    })
    .filter((item): item is TerracottaTestimonialItem => item !== null);

  if (items.length === 0) return null;

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title: readString(raw, 'title') ?? sec.title,
    items,
  };
}

function extractCtaBanner(
  sections: SiteSectionsMap,
  allowHttp: boolean,
): TerracottaCtaBanner | null {
  const sec = sections.cta_banner;
  if (!sec) return null;
  const raw = asRecord(sec.content);
  const title = readString(raw, 'title');
  if (!title) return null;

  return {
    eyebrow: readString(raw, 'eyebrow'),
    title,
    description: readString(raw, 'description'),
    ctaLabel: readString(raw, 'cta_label'),
    ctaHref: safeHref(readString(raw, 'cta_href'), allowHttp),
    illustrationUrl: safeImage(readString(raw, 'illustration_url'), allowHttp),
    illustrationAlt: readString(raw, 'illustration_alt') ?? title,
  };
}

function extractContact(sections: SiteSectionsMap, allowHttp: boolean): TerracottaContact | null {
  const sec = sections.contact;
  if (!sec) return null;
  const raw = asRecord(sec.content);

  const email = readString(raw, 'email');
  const phone = readString(raw, 'phone');
  const location = readString(raw, 'location');
  const copyrightText = readString(raw, 'copyright_text');

  const rawSocial = Array.isArray(raw.social_links) ? raw.social_links : [];
  const socialLinks: TerracottaSocialLink[] = rawSocial
    .map((entry) => {
      const rec = asRecord(entry);
      const label = readString(rec, 'label');
      const url = sanitizeSafeUrl(readString(rec, 'url'), { allowHttp, allowRelative: false });
      if (!label || !url) return null;
      return {
        label,
        platform: (readString(rec, 'platform') ?? label).toLowerCase(),
        url,
      };
    })
    .filter((item): item is TerracottaSocialLink => item !== null);

  if (!email && !phone && !location && socialLinks.length === 0 && !copyrightText) {
    return null;
  }

  return {
    email,
    phone,
    location,
    copyrightText,
    socialLinks,
  };
}

export function extractTerracottaContent(
  sections: SiteSectionsMap,
  options: ExtractTerracottaOptions = {},
): TerracottaContent {
  const allowHttp = options.allowHttpUrls === true;
  return {
    hero: extractHero(sections, allowHttp),
    about: extractAbout(sections, allowHttp),
    services: extractServices(sections),
    toolkit: extractToolkit(sections),
    testimonials: extractTestimonials(sections, allowHttp),
    ctaBanner: extractCtaBanner(sections, allowHttp),
    contact: extractContact(sections, allowHttp),
  };
}
