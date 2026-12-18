import type { SiteSection, SiteSectionsMap } from './types.js';
import { normalizeHtmlContent, sanitizeSafeUrl } from './utils/url.js';

export interface PortfolioHero {
  name: string;
  role: string | null;
  headline: string | null;
  summary: string | null;
  avatarUrl: string | null;
  location: string | null;
  availableForWork: boolean;
  availabilityLabel: string | null;
  cvUrl: string | null;
  primaryCtaLabel: string | null;
  primaryCtaHref: string | null;
}

export interface PortfolioSocialLink {
  platform: string | null;
  label: string;
  url: string;
}

export interface PortfolioAbout {
  title: string;
  bodyHtml: string;
  highlights: string[];
  socialLinks: PortfolioSocialLink[];
}

export interface PortfolioProjectItem {
  title: string;
  summary: string | null;
  role: string | null;
  period: string | null;
  imageUrl: string | null;
  tags: string[];
  demoUrl: string | null;
  repoUrl: string | null;
  featured: boolean;
}

export interface PortfolioProjects {
  title: string;
  subtitle: string | null;
  items: PortfolioProjectItem[];
}

export type PortfolioExperienceType = 'work' | 'education' | 'certification';

export interface PortfolioExperienceItem {
  role: string;
  organization: string;
  period: string;
  location: string | null;
  summary: string | null;
  type: PortfolioExperienceType;
}

export interface PortfolioExperience {
  title: string;
  items: PortfolioExperienceItem[];
}

export interface PortfolioSkillGroup {
  category: string;
  items: string[];
}

export interface PortfolioSkills {
  title: string;
  groups: PortfolioSkillGroup[];
}

export interface PortfolioContact {
  title: string;
  subtitle: string | null;
  email: string | null;
  phone: string | null;
  whatsappUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  location: string | null;
}

export interface PortfolioContent {
  hero: PortfolioHero | null;
  about: PortfolioAbout | null;
  projects: PortfolioProjects | null;
  experience: PortfolioExperience | null;
  skills: PortfolioSkills | null;
  contact: PortfolioContact | null;
}

export interface ExtractPortfolioOptions {
  /** Allow http:// URLs strictly for local development. Defaults to false. */
  allowHttpUrls?: boolean;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickField(obj: UnknownRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      return obj[key];
    }
  }
  return undefined;
}

function asString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true';
  return false;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    const out: string[] = [];
    for (const entry of value) {
      if (typeof entry === 'string') {
        const clean = entry.trim();
        if (clean) out.push(clean);
      } else if (isRecord(entry)) {
        const text = asString(pickField(entry, 'text', 'label', 'name', 'value'));
        if (text) out.push(text);
      }
    }
    return out;
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return [];
}

/**
 * Extracts richtext HTML safely from either:
 * - a plain HTML/text string,
 * - a TipTap object `{ html: string }`,
 * - or a fallback `section.body_html` property.
 */
function extractRichTextHtml(section: SiteSection): string {
  const content = isRecord(section.content) ? section.content : {};
  const candidates: unknown[] = [
    pickField(content, 'bodyHtml', 'body_html', 'body'),
    (section as unknown as UnknownRecord).body_html,
    section.description,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const normalized = normalizeHtmlContent(candidate);
      if (normalized) return normalized;
    } else if (isRecord(candidate) && typeof candidate.html === 'string') {
      const normalized = normalizeHtmlContent(candidate.html);
      if (normalized) return normalized;
    }
  }

  return '';
}

function extractHero(section: SiteSection | undefined, allowHttp: boolean): PortfolioHero | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};

  const name = asString(pickField(content, 'name')) ?? asString(section.title);
  const role = asString(pickField(content, 'role'));
  const headline = asString(pickField(content, 'headline'));
  const summary = asString(pickField(content, 'summary')) ?? asString(section.description);
  const avatarUrl = sanitizeSafeUrl(asString(pickField(content, 'avatarUrl', 'avatar_url')), {
    allowHttp,
    allowRelative: true,
  });
  const location = asString(pickField(content, 'location'));
  const availableForWork = asBoolean(
    pickField(content, 'availableForWork', 'available_for_work'),
  );
  const availabilityLabel =
    asString(pickField(content, 'availabilityLabel', 'availability_label')) ??
    (availableForWork ? 'Disponible para trabajar' : null);
  const cvUrl = sanitizeSafeUrl(asString(pickField(content, 'cvUrl', 'cv_url')), {
    allowHttp,
    allowRelative: false,
  });
  const primaryCtaLabel = asString(
    pickField(content, 'primaryCtaLabel', 'primary_cta_label'),
  );
  // Explicitly allow internal anchors (#contacto, #proyectos), root-relative paths, and https:// URLs
  const primaryCtaHref = sanitizeSafeUrl(
    asString(pickField(content, 'primaryCtaHref', 'primary_cta_href')),
    {
      allowHttp,
      allowRelative: true,
    },
  );

  if (!name && !headline && !summary) return null;

  return {
    name: name ?? headline ?? 'Portafolio',
    role,
    headline,
    summary,
    avatarUrl,
    location,
    availableForWork,
    availabilityLabel,
    cvUrl,
    primaryCtaLabel,
    primaryCtaHref,
  };
}

function extractAbout(section: SiteSection | undefined, allowHttp: boolean): PortfolioAbout | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};

  const title = asString(pickField(content, 'title')) ?? asString(section.title) ?? 'Sobre mí';
  const bodyHtml = extractRichTextHtml(section);
  const highlights = asStringList(pickField(content, 'highlights'));

  const rawSocials = pickField(content, 'socialLinks', 'social_links');
  const socialLinks: PortfolioSocialLink[] = [];
  if (Array.isArray(rawSocials)) {
    for (const entry of rawSocials) {
      if (!isRecord(entry)) continue;
      const safeUrl = sanitizeSafeUrl(asString(pickField(entry, 'url', 'href')), {
        allowHttp,
        allowRelative: false,
      });
      if (!safeUrl) continue;
      const platform = asString(pickField(entry, 'platform'));
      const label = asString(pickField(entry, 'label')) ?? platform ?? safeUrl;
      socialLinks.push({ platform, label, url: safeUrl });
    }
  }

  if (!bodyHtml && highlights.length === 0 && socialLinks.length === 0) {
    return null;
  }

  return { title, bodyHtml, highlights, socialLinks };
}

function extractProjects(
  section: SiteSection | undefined,
  allowHttp: boolean,
): PortfolioProjects | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};
  const rawItems = pickField(content, 'items');
  if (!Array.isArray(rawItems)) return null;

  const items: PortfolioProjectItem[] = [];
  for (const entry of rawItems) {
    if (!isRecord(entry)) continue;
    const title = asString(pickField(entry, 'title', 'name'));
    if (!title) continue;

    items.push({
      title,
      summary: asString(pickField(entry, 'summary', 'description')),
      role: asString(pickField(entry, 'role')),
      period: asString(pickField(entry, 'period', 'year')),
      imageUrl: sanitizeSafeUrl(asString(pickField(entry, 'imageUrl', 'image_url')), {
        allowHttp,
        allowRelative: true,
      }),
      tags: asStringList(pickField(entry, 'tags')),
      demoUrl: sanitizeSafeUrl(asString(pickField(entry, 'demoUrl', 'demo_url')), {
        allowHttp,
        allowRelative: false,
      }),
      repoUrl: sanitizeSafeUrl(asString(pickField(entry, 'repoUrl', 'repo_url')), {
        allowHttp,
        allowRelative: false,
      }),
      featured: asBoolean(pickField(entry, 'featured')),
    });
  }

  if (items.length === 0) return null;

  return {
    title: asString(pickField(content, 'title')) ?? asString(section.title) ?? 'Proyectos',
    subtitle: asString(pickField(content, 'subtitle')) ?? asString(section.description),
    items,
  };
}

function normalizeExperienceType(value: unknown): PortfolioExperienceType {
  const raw = asString(value)?.toLowerCase();
  if (raw === 'education' || raw === 'certification' || raw === 'work') {
    return raw;
  }
  return 'work';
}

function extractExperience(section: SiteSection | undefined): PortfolioExperience | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};
  const rawItems = pickField(content, 'items');
  if (!Array.isArray(rawItems)) return null;

  const items: PortfolioExperienceItem[] = [];
  for (const entry of rawItems) {
    if (!isRecord(entry)) continue;
    const role = asString(pickField(entry, 'role', 'title'));
    const organization = asString(pickField(entry, 'organization', 'company', 'institution'));
    if (!role || !organization) continue;

    items.push({
      role,
      organization,
      period: asString(pickField(entry, 'period')) ?? '',
      location: asString(pickField(entry, 'location')),
      summary: asString(pickField(entry, 'summary', 'description')),
      type: normalizeExperienceType(pickField(entry, 'type')),
    });
  }

  if (items.length === 0) return null;

  return {
    title:
      asString(pickField(content, 'title')) ??
      asString(section.title) ??
      'Experiencia y Formación',
    items,
  };
}

function extractSkills(section: SiteSection | undefined): PortfolioSkills | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};
  const rawGroups = pickField(content, 'groups');
  if (!Array.isArray(rawGroups)) return null;

  const groups: PortfolioSkillGroup[] = [];
  for (const entry of rawGroups) {
    if (!isRecord(entry)) continue;
    const category = asString(pickField(entry, 'category', 'name', 'title'));
    const items = asStringList(pickField(entry, 'items', 'skills'));
    if (!category || items.length === 0) continue;
    groups.push({ category, items });
  }

  if (groups.length === 0) return null;

  return {
    title: asString(pickField(content, 'title')) ?? asString(section.title) ?? 'Habilidades',
    groups,
  };
}

function extractContact(
  section: SiteSection | undefined,
  allowHttp: boolean,
): PortfolioContact | null {
  if (!section) return null;
  const content = isRecord(section.content) ? section.content : {};

  const email = asString(pickField(content, 'email'));
  const phone = asString(pickField(content, 'phone'));
  const whatsappUrl = sanitizeSafeUrl(
    asString(pickField(content, 'whatsappUrl', 'whatsapp_url')),
    { allowHttp, allowRelative: false },
  );
  const linkedinUrl = sanitizeSafeUrl(
    asString(pickField(content, 'linkedinUrl', 'linkedin_url')),
    { allowHttp, allowRelative: false },
  );
  const githubUrl = sanitizeSafeUrl(asString(pickField(content, 'githubUrl', 'github_url')), {
    allowHttp,
    allowRelative: false,
  });
  const location = asString(pickField(content, 'location'));

  if (!email && !phone && !whatsappUrl && !linkedinUrl && !githubUrl && !location) {
    return null;
  }

  return {
    title: asString(pickField(content, 'title')) ?? asString(section.title) ?? 'Contacto',
    subtitle: asString(pickField(content, 'subtitle')) ?? asString(section.description),
    email,
    phone,
    whatsappUrl,
    linkedinUrl,
    githubUrl,
    location,
  };
}

/**
 * Defensive pure parser for the unified 6-section portfolio schema
 * (`hero`, `about`, `projects`, `experience`, `skills`, `contact`).
 *
 * Reusable across all portfolio templates (`minimal`, `bento`, `editorial`, etc.)
 * with zero env var reads and zero module-level state.
 */
export function extractPortfolioContent(
  sections: SiteSectionsMap,
  options: ExtractPortfolioOptions = {},
): PortfolioContent {
  const allowHttp = options.allowHttpUrls === true;

  return {
    hero: extractHero(sections.hero, allowHttp),
    about: extractAbout(sections.about, allowHttp),
    projects: extractProjects(sections.projects, allowHttp),
    experience: extractExperience(sections.experience),
    skills: extractSkills(sections.skills),
    contact: extractContact(sections.contact, allowHttp),
  };
}
