import type { SiteStatus } from '../types.js';
import {
  SEO_SETTINGS_GROUP,
  SEO_SETTING_KEYS,
  createSeoSettingsSchema,
  createSeoSettingsValues,
  type GlobalSeoDefaults,
  type SeoSettingKey,
} from '../seo-schema.js';
import { sanitizeSafeUrl } from './url.js';

export {
  SEO_SETTINGS_GROUP,
  SEO_SETTING_KEYS,
  createSeoSettingsSchema,
  createSeoSettingsValues,
  type GlobalSeoDefaults,
  type SeoSettingKey,
};

export interface ResolvedGlobalSeo {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  ogImageUrl: string | null;
  robotsNoindex: boolean;
}

export interface SeoMetaInput {
  title: string;
  siteName?: string | null;
  description?: string | null;
  canonicalUrl?: string | null;
  ogImage?: string | null;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  locale?: string;
  jsonLd?: Record<string, unknown> | null;
  allowHttpUrls?: boolean;
  /** When true, uses `title` verbatim without appending `| siteName`. */
  skipSiteNameSuffix?: boolean;
}

export interface SeoMeta {
  title: string;
  siteName: string | null;
  description: string;
  canonicalUrl: string | null;
  ogImage: string | null;
  ogType: 'website' | 'article';
  robots: string;
  locale: string;
  jsonLd: Record<string, unknown> | null;
}

export interface RouteSeoOverride {
  title?: string | null;
  siteName?: string | null;
  description?: string | null;
  canonicalUrl?: string | null;
  canonicalPath?: string | null;
  ogImage?: string | null;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  locale?: string;
  jsonLd?: Record<string, unknown> | null;
  /** When true, uses `route.title` verbatim without appending `| siteName`. */
  skipSiteNameSuffix?: boolean;
}

export interface ResolveSiteSeoInput {
  siteStatus?: SiteStatus | null;
  globalSeo: ResolvedGlobalSeo;
  route?: RouteSeoOverride;
  siteUrl?: string | null;
  /** Optional demo/section fallback image used only when neither route nor global SEO sets an OG image. */
  fallbackOgImage?: string | null;
  allowHttpUrls?: boolean;
}

/**
 * Extracts typed global SEO settings from the output of `resolveSiteSettings(...)`,
 * falling back cleanly to `fallbackDefaults` when fields are absent or invalid.
 */
export function extractGlobalSeoSettings(
  resolvedSettings: Record<string, unknown> | null | undefined,
  fallbackDefaults: GlobalSeoDefaults,
  options: { allowHttpUrls?: boolean; allowRelativeUrls?: boolean } = {},
): ResolvedGlobalSeo {
  const source = resolvedSettings ?? {};

  const rawSiteName = source[SEO_SETTING_KEYS.siteName];
  const siteName =
    typeof rawSiteName === 'string' && rawSiteName.trim()
      ? rawSiteName.trim()
      : fallbackDefaults.siteName.trim();

  const rawDefaultTitle = source[SEO_SETTING_KEYS.defaultTitle];
  const defaultTitle =
    typeof rawDefaultTitle === 'string' && rawDefaultTitle.trim()
      ? rawDefaultTitle.trim()
      : fallbackDefaults.defaultTitle.trim();

  const rawDefaultDescription = source[SEO_SETTING_KEYS.defaultDescription];
  const defaultDescription =
    typeof rawDefaultDescription === 'string' && rawDefaultDescription.trim()
      ? rawDefaultDescription.trim()
      : fallbackDefaults.defaultDescription.trim();

  const rawOgCandidate = source[SEO_SETTING_KEYS.ogImageUrl];
  const rawOg: string | null =
    typeof rawOgCandidate === 'string'
      ? rawOgCandidate
      : (fallbackDefaults.ogImageUrl ?? null);

  const ogImageUrl = sanitizeSafeUrl(rawOg, {
    allowHttp: options.allowHttpUrls === true,
    allowRelative: options.allowRelativeUrls === true,
  });

  const rawNoindex = source[SEO_SETTING_KEYS.robotsNoindex];
  const robotsNoindex =
    typeof rawNoindex === 'boolean' ? rawNoindex : fallbackDefaults.robotsNoindex === true;

  return {
    siteName,
    defaultTitle,
    defaultDescription,
    ogImageUrl,
    robotsNoindex,
  };
}

function resolveCanonicalUrl(
  explicitCanonical: string | null | undefined,
  canonicalPath: string | null | undefined,
  siteUrl: string | null | undefined,
  allowHttpUrls: boolean,
): string | null {
  const safeExplicit = sanitizeSafeUrl(explicitCanonical, {
    allowHttp: allowHttpUrls,
    allowRelative: false,
  });
  if (safeExplicit) return safeExplicit;

  const safeSiteUrl = sanitizeSafeUrl(siteUrl, {
    allowHttp: allowHttpUrls,
    allowRelative: false,
  });
  if (!safeSiteUrl) return null;

  if (!canonicalPath || canonicalPath === '/') {
    return safeSiteUrl;
  }

  try {
    const base = safeSiteUrl.endsWith('/') ? safeSiteUrl : `${safeSiteUrl}/`;
    const normalizedPath = canonicalPath.replace(/^\/+/, '');
    const joined = new URL(normalizedPath, base).toString();
    return sanitizeSafeUrl(joined, {
      allowHttp: allowHttpUrls,
      allowRelative: false,
    });
  } catch {
    return safeSiteUrl;
  }
}

function resolveSafeOgImage(
  candidates: Array<string | null | undefined>,
  siteUrl: string | null | undefined,
  allowHttpUrls: boolean,
): string | null {
  const safeSiteUrl = sanitizeSafeUrl(siteUrl, {
    allowHttp: allowHttpUrls,
    allowRelative: false,
  });

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;

    // Reject mailto:/tel:/#hash as OG image candidates
    if (trimmed.startsWith('#') || /^(mailto|tel):/i.test(trimmed)) continue;

    const safe = sanitizeSafeUrl(trimmed, {
      allowHttp: allowHttpUrls,
      allowRelative: true,
    });
    if (!safe) continue;

    if (safe.startsWith('/')) {
      if (safeSiteUrl) {
        try {
          const absolute = new URL(safe, safeSiteUrl).toString();
          const verified = sanitizeSafeUrl(absolute, {
            allowHttp: allowHttpUrls,
            allowRelative: false,
          });
          if (verified) return verified;
        } catch {
          // Fall through to returning safe relative path in demo mode
        }
      }
      return safe;
    }

    return safe;
  }

  return null;
}

/**
 * Pure helper to build normalized SEO metadata for SeoHead.astro.
 * All external URLs are validated through sanitizeSafeUrl.
 */
export function buildSeoMeta(input: SeoMetaInput): SeoMeta {
  const cleanTitle = input.title.trim();
  const siteName = input.siteName?.trim() || null;
  const fullTitle =
    !input.skipSiteNameSuffix &&
    siteName &&
    cleanTitle &&
    !cleanTitle.toLowerCase().includes(siteName.toLowerCase())
      ? `${cleanTitle} | ${siteName}`
      : cleanTitle || siteName || 'Sitio Web';

  const description = (input.description ?? '').trim();
  const canonicalUrl = sanitizeSafeUrl(input.canonicalUrl, {
    allowHttp: input.allowHttpUrls,
    allowRelative: false,
  });
  const ogImage = sanitizeSafeUrl(input.ogImage, {
    allowHttp: input.allowHttpUrls,
    allowRelative: true,
  });

  return {
    title: fullTitle,
    siteName,
    description,
    canonicalUrl,
    ogImage,
    ogType: input.ogType ?? 'website',
    robots: input.noindex ? 'noindex, nofollow' : 'index, follow',
    locale: input.locale ?? 'es_CL',
    jsonLd: input.jsonLd ?? null,
  };
}

/**
 * Resolves final page SEO metadata respecting strict precedence:
 *   1. Suspended site (`siteStatus.suspended === true`) -> neutral title + `noindex, nofollow`, zero business metadata.
 *   2. Route/entity SEO (`route` overrides, e.g. `article.seo`, `gallery.seo`, `404` noindex).
 *   3. Tenant global SEO (`site_settings.values` via `globalSeo`).
 *   4. Blueprint local defaults (demo mode / unset fields).
 *
 * `robots` applies `Boolean(route?.noindex || globalSeo.robotsNoindex)` so a global noindex
 * always protects every route across the site.
 */
export function resolveSiteSeo(input: ResolveSiteSeoInput): SeoMeta {
  const { siteStatus, globalSeo, route, siteUrl, fallbackOgImage, allowHttpUrls = false } = input;

  if (siteStatus?.suspended === true) {
    const suspendedTitle =
      siteStatus.reason === 'MAINTENANCE'
        ? 'Sitio en mantenimiento'
        : 'Sitio web fuera de servicio';
    return {
      title: suspendedTitle,
      siteName: null,
      description: '',
      canonicalUrl: null,
      ogImage: null,
      ogType: 'website',
      robots: 'noindex, nofollow',
      locale: route?.locale ?? 'es_CL',
      jsonLd: null,
    };
  }

  const effectiveSiteName = route?.siteName?.trim() || globalSeo.siteName.trim() || null;
  const routeTitle = route?.title?.trim() || '';
  const usingDefaultTitle = !routeTitle;
  const effectiveTitle = routeTitle || globalSeo.defaultTitle.trim() || effectiveSiteName || 'Sitio Web';

  const effectiveDescription =
    route?.description?.trim() || globalSeo.defaultDescription.trim() || '';

  const canonicalUrl = resolveCanonicalUrl(
    route?.canonicalUrl,
    route?.canonicalPath,
    siteUrl,
    allowHttpUrls,
  );

  const ogImage = resolveSafeOgImage(
    [route?.ogImage, globalSeo.ogImageUrl, fallbackOgImage],
    siteUrl,
    allowHttpUrls,
  );

  const noindex = Boolean(route?.noindex || globalSeo.robotsNoindex);

  return buildSeoMeta({
    title: effectiveTitle,
    siteName: effectiveSiteName,
    description: effectiveDescription,
    canonicalUrl,
    ogImage,
    ogType: route?.ogType ?? 'website',
    noindex,
    locale: route?.locale ?? 'es_CL',
    jsonLd: route?.jsonLd ?? null,
    allowHttpUrls,
    skipSiteNameSuffix: route?.skipSiteNameSuffix ?? usingDefaultTitle,
  });
}
