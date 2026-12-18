import {
  createTenantClient,
  extractPortfolioContent,
  fetchBlogArticleBySlug,
  fetchBlogModule,
  fetchGalleriesModule,
  fetchGalleryBySlug,
  fetchSiteSections,
  resolveSiteStatus,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type GalleryDetail,
  type GallerySummary,
  type ModuleAvailability,
  type PortfolioContent,
  type SiteSectionsMap,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import {
  DEMO_PORTFOLIO_ARTICLES,
  DEMO_PORTFOLIO_ARTICLE_SUMMARIES,
  DEMO_PORTFOLIO_GALLERIES,
  DEMO_PORTFOLIO_SECTIONS,
} from './demo-data';
import { withBase } from './base';

const VALID_PORTFOLIO_THEMES = new Set(['minimal-light', 'minimal-dark', 'minimal-classic']);

/**
 * Single point in @kropy/tpl-portfolio-minimal where build-time env vars are read.
 * Never import this file from client-side scripts or interactive islands.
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
    'minimal-light';
  const siteUrl = import.meta.env.SITE_URL?.trim() || process.env.SITE_URL?.trim() || undefined;
  const allowHttpUrls =
    (import.meta.env.ALLOW_HTTP_URLS ?? process.env.ALLOW_HTTP_URLS) === 'true';

  const theme: SiteTheme = VALID_PORTFOLIO_THEMES.has(rawTheme) ? rawTheme : 'minimal-light';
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

export interface PortfolioNavItem {
  label: string;
  href: string;
}

export interface LoadedPortfolioBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  portfolio: PortfolioContent;
  articles: BlogArticleSummary[];
  blogStatus: ModuleAvailability;
  galleries: GallerySummary[];
  galleryStatus: ModuleAvailability;
  navItems: PortfolioNavItem[];
}

export async function loadPortfolioStatus(): Promise<{
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
}> {
  const context = getTenantContext();
  const siteStatus = await resolveSiteStatus(context.client, {
    tenantId: context.tenantId,
    isProd: context.client ? context.isProd : false,
  });

  return { context, siteStatus };
}

export async function loadPortfolioBundle(): Promise<LoadedPortfolioBundle> {
  const { context, siteStatus } = await loadPortfolioStatus();

  if (siteStatus.suspended) {
    return {
      context,
      siteStatus,
      siteName: 'Portafolio',
      portfolio: extractPortfolioContent({}),
      articles: [],
      blogStatus: 'SUSPENDED',
      galleries: [],
      galleryStatus: 'SUSPENDED',
      navItems: [],
    };
  }

  let sections: SiteSectionsMap;
  let articles: BlogArticleSummary[];
  let blogStatus: ModuleAvailability;
  let galleries: GallerySummary[];
  let galleryStatus: ModuleAvailability;

  if (!context.client && siteStatus.isDemoMode) {
    sections = DEMO_PORTFOLIO_SECTIONS;
    articles = DEMO_PORTFOLIO_ARTICLE_SUMMARIES;
    blogStatus = articles.length > 0 ? 'ENABLED' : 'EMPTY';
    galleries = DEMO_PORTFOLIO_GALLERIES;
    galleryStatus = galleries.length > 0 ? 'ENABLED' : 'EMPTY';
  } else {
    const loaderOptions = {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    };

    const [loadedSections, blogMod, galleryMod] = await Promise.all([
      fetchSiteSections(context.client, loaderOptions),
      fetchBlogModule(context.client, loaderOptions),
      fetchGalleriesModule(context.client, loaderOptions),
    ]);

    sections = loadedSections;
    articles = blogMod.items;
    blogStatus = blogMod.status;
    galleries = galleryMod.items;
    galleryStatus = galleryMod.status;
  }

  const portfolio = extractPortfolioContent(sections, {
    allowHttpUrls: context.allowHttpUrls,
  });

  const siteName = portfolio.hero?.name || 'Portafolio';

  // Auto-adaptable navigation: strictly reflects active sections & enabled non-empty modules
  const navItems: PortfolioNavItem[] = [];
  if (portfolio.about) navItems.push({ label: 'Sobre mí', href: withBase('/#sobre-mi') });
  if (portfolio.projects) navItems.push({ label: 'Proyectos', href: withBase('/#proyectos') });
  if (portfolio.experience) navItems.push({ label: 'Experiencia', href: withBase('/#experiencia') });
  if (portfolio.skills) navItems.push({ label: 'Habilidades', href: withBase('/#habilidades') });
  if (galleryStatus === 'ENABLED' && galleries.length > 0) {
    navItems.push({ label: 'Galería', href: withBase('/galeria') });
  }
  if (blogStatus === 'ENABLED' && articles.length > 0) {
    navItems.push({ label: 'Blog', href: withBase('/blog') });
  }
  if (portfolio.contact) navItems.push({ label: 'Contacto', href: withBase('/#contacto') });

  return {
    context,
    siteStatus,
    siteName,
    portfolio,
    articles,
    blogStatus,
    galleries,
    galleryStatus,
    navItems,
  };
}

export async function loadPortfolioArticleBySlug(slug: string): Promise<BlogArticleDetail | null> {
  const { context, siteStatus } = await loadPortfolioStatus();
  if (siteStatus.suspended) return null;

  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_PORTFOLIO_ARTICLES.find((a) => a.slug === slug) ?? null;
  }

  return fetchBlogArticleBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}

export async function loadPortfolioGalleryBySlug(slug: string): Promise<GalleryDetail | null> {
  const { context, siteStatus } = await loadPortfolioStatus();
  if (siteStatus.suspended) return null;

  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_PORTFOLIO_GALLERIES.find((g) => g.slug === slug) ?? null;
  }

  return fetchGalleryBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}
