import { sanitizeSafeUrl } from './url.js';

export interface SeoMetaInput {
  title: string;
  siteName?: string;
  description?: string | null;
  canonicalUrl?: string | null;
  ogImage?: string | null;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  locale?: string;
  jsonLd?: Record<string, unknown> | null;
  allowHttpUrls?: boolean;
}

export interface SeoMeta {
  title: string;
  description: string;
  canonicalUrl: string | null;
  ogImage: string | null;
  ogType: 'website' | 'article';
  robots: string;
  locale: string;
  jsonLd: Record<string, unknown> | null;
}

/**
 * Pure helper to build normalized SEO metadata for SeoHead.astro.
 * All external URLs are validated through sanitizeSafeUrl.
 */
export function buildSeoMeta(input: SeoMetaInput): SeoMeta {
  const cleanTitle = input.title.trim();
  const siteName = input.siteName?.trim();
  const fullTitle =
    siteName && cleanTitle && !cleanTitle.toLowerCase().includes(siteName.toLowerCase())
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
    description,
    canonicalUrl,
    ogImage,
    ogType: input.ogType ?? 'website',
    robots: input.noindex ? 'noindex, nofollow' : 'index, follow',
    locale: input.locale ?? 'es_CL',
    jsonLd: input.jsonLd ?? null,
  };
}
