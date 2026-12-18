import {
  createTenantClient,
  fetchBlogArticleBySlug,
  fetchBlogArticles,
  fetchCatalogItems,
  fetchGalleries,
  fetchGalleryBySlug,
  fetchSiteSections,
  resolveSiteStatus,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type CatalogItemView,
  type GalleryDetail,
  type GallerySummary,
  type SiteSectionsMap,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import {
  DEMO_ARTICLES,
  DEMO_ARTICLE_SUMMARIES,
  DEMO_CATALOG,
  DEMO_GALLERIES,
  DEMO_SECTIONS,
} from './demo-data';
import { withBase } from './base';

const VALID_THEMES = new Set(['default', 'editorial', 'minimal']);

/**
 * Single point in @kropy/site-base where build-time environment variables are read.
 * Never import this module from client-side <script> tags or interactive islands.
 */
export function getTenantContext(): TenantRuntimeContext {
  const apiUrl = import.meta.env.IKEDA_API_URL?.trim() || process.env.IKEDA_API_URL?.trim() || '';
  const apiKey = import.meta.env.IKEDA_API_KEY?.trim() || process.env.IKEDA_API_KEY?.trim() || '';
  const tenantId =
    import.meta.env.IKEDA_TENANT_ID?.trim() || process.env.IKEDA_TENANT_ID?.trim() || undefined;
  const rawMode =
    import.meta.env.IKEDA_API_MODE?.trim() || process.env.IKEDA_API_MODE?.trim() || 'monolith';
  const rawTheme =
    import.meta.env.SITE_THEME?.trim().toLowerCase() ||
    process.env.SITE_THEME?.trim().toLowerCase() ||
    'default';
  const siteUrl = import.meta.env.SITE_URL?.trim() || process.env.SITE_URL?.trim() || undefined;
  const allowHttpUrls =
    (import.meta.env.ALLOW_HTTP_URLS ?? process.env.ALLOW_HTTP_URLS) === 'true';

  const theme: SiteTheme = VALID_THEMES.has(rawTheme) ? rawTheme : 'default';
  const hasCredentials = Boolean(apiUrl && apiKey);

  const client = hasCredentials
    ? createTenantClient({
        baseUrl: apiUrl,
        apiKey,
        tenantId,
        mode: rawMode === 'microservices' ? 'microservices' : 'monolith',
      })
    : null;

  return {
    client,
    tenantId,
    theme,
    siteUrl,
    isProd: Boolean(import.meta.env.PROD),
    allowHttpUrls,
  };
}

export interface SiteNavigationItem {
  label: string;
  href: string;
}

export interface LoadedSiteBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  sections: SiteSectionsMap;
  catalog: CatalogItemView[];
  articles: BlogArticleSummary[];
  galleries: GallerySummary[];
  navItems: SiteNavigationItem[];
}

export async function loadSiteStatus(): Promise<{
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
}> {
  const context = getTenantContext();
  // When no credentials are configured in local dev / CI smoke builds, allow clean demo mode.
  const siteStatus = await resolveSiteStatus(context.client, {
    tenantId: context.tenantId,
    isProd: context.client ? context.isProd : false,
  });

  return { context, siteStatus };
}

export async function loadSiteBundle(): Promise<LoadedSiteBundle> {
  const { context, siteStatus } = await loadSiteStatus();

  if (siteStatus.suspended) {
    return {
      context,
      siteStatus,
      siteName: 'Sitio Web',
      sections: {},
      catalog: [],
      articles: [],
      galleries: [],
      navItems: [],
    };
  }

  let sections: SiteSectionsMap;
  let catalog: CatalogItemView[];
  let articles: BlogArticleSummary[];
  let galleries: GallerySummary[];

  if (!context.client && siteStatus.isDemoMode) {
    sections = DEMO_SECTIONS;
    catalog = DEMO_CATALOG;
    articles = DEMO_ARTICLE_SUMMARIES;
    galleries = DEMO_GALLERIES;
  } else {
    const loaderOptions = {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    };

    [sections, catalog, articles, galleries] = await Promise.all([
      fetchSiteSections(context.client, loaderOptions),
      fetchCatalogItems(context.client, loaderOptions),
      fetchBlogArticles(context.client, loaderOptions),
      fetchGalleries(context.client, loaderOptions),
    ]);
  }

  const heroTitle =
    typeof sections.hero?.title === 'string' && sections.hero.title.trim()
      ? sections.hero.title.trim()
      : 'Sitio Web';

  // Conditional navigation: only expose links for active modules/sections with content
  const navItems: SiteNavigationItem[] = [{ label: 'Inicio', href: withBase('/') }];
  if (sections.about) navItems.push({ label: 'Nosotros', href: withBase('/#nosotros') });
  if (catalog.length > 0) navItems.push({ label: 'Servicios', href: withBase('/#servicios') });
  if (galleries.length > 0) navItems.push({ label: 'Galería', href: withBase('/galeria') });
  if (articles.length > 0) navItems.push({ label: 'Blog', href: withBase('/blog') });
  if (sections.contact) navItems.push({ label: 'Contacto', href: withBase('/#contacto') });

  return {
    context,
    siteStatus,
    siteName: heroTitle,
    sections,
    catalog,
    articles,
    galleries,
    navItems,
  };
}

export async function loadArticleBySlug(slug: string): Promise<BlogArticleDetail | null> {
  const { context, siteStatus } = await loadSiteStatus();
  if (siteStatus.suspended) return null;

  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_ARTICLES.find((a) => a.slug === slug) ?? null;
  }

  return fetchBlogArticleBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}

export async function loadGalleryBySlug(slug: string): Promise<GalleryDetail | null> {
  const { context, siteStatus } = await loadSiteStatus();
  if (siteStatus.suspended) return null;

  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_GALLERIES.find((g) => g.slug === slug) ?? null;
  }

  return fetchGalleryBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}
