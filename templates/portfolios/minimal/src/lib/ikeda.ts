import {
  buildSafeCssVarsRule,
  createTenantClient,
  extractGlobalSeoSettings,
  extractPortfolioContent,
  fetchBlogArticleBySlug,
  fetchBlogModule,
  fetchGalleriesModule,
  fetchGalleryBySlug,
  fetchSiteSections,
  fetchSiteSettings,
  resolveSiteSettings,
  resolveSiteStatus,
  sanitizeHexColor,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type GalleryDetail,
  type GallerySummary,
  type ModuleAvailability,
  type PortfolioContent,
  type ResolvedGlobalSeo,
  type SiteSectionsMap,
  type SiteSettings,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import { MINIMAL_SEO_DEFAULTS, blueprint } from '../blueprint';
import {
  DEMO_PORTFOLIO_ARTICLES,
  DEMO_PORTFOLIO_ARTICLE_SUMMARIES,
  DEMO_PORTFOLIO_GALLERIES,
  DEMO_PORTFOLIO_SECTIONS,
} from './demo-data';
import { withBase } from './base';

const VALID_PORTFOLIO_THEMES = new Set(['minimal-light', 'minimal-dark', 'minimal-classic']);

/**
 * Per-build in-memory cache for `site_settings` in this SSG template app layer.
 * Keeps `@kropy/astro-kit` 100% stateless while deduplicating API calls across routes.
 */
let cachedSettingsKey: string | null = null;
let cachedSettingsPromise: Promise<SiteSettings | null> | null = null;

function readEnvTheme(): string | undefined {
  const raw =
    import.meta.env.SITE_THEME?.trim().toLowerCase() ||
    process.env.SITE_THEME?.trim().toLowerCase() ||
    '';
  return VALID_PORTFOLIO_THEMES.has(raw) ? raw : undefined;
}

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
  const envTheme = readEnvTheme();
  const siteUrl = import.meta.env.SITE_URL?.trim() || process.env.SITE_URL?.trim() || undefined;
  const allowHttpUrls =
    (import.meta.env.ALLOW_HTTP_URLS ?? process.env.ALLOW_HTTP_URLS) === 'true';

  const theme: SiteTheme = envTheme ?? 'minimal-light';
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

export interface ResolvedPortfolioDesign {
  theme: SiteTheme;
  accentColor: string | null;
  faviconHref: string;
  showThemeToggle: boolean;
  customCss: string | null;
}

export interface LoadedPortfolioBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  design: ResolvedPortfolioDesign;
  globalSeo: ResolvedGlobalSeo;
  portfolio: PortfolioContent;
  articles: BlogArticleSummary[];
  blogStatus: ModuleAvailability;
  galleries: GallerySummary[];
  galleryStatus: ModuleAvailability;
  navItems: PortfolioNavItem[];
}

function getCachedSiteSettings(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
): Promise<SiteSettings | null> {
  if (!context.client || siteStatus.suspended) {
    return Promise.resolve(null);
  }

  // Always fetch fresh settings in `astro dev` so changes in portal/web appear on reload.
  if (!context.isProd) {
    return fetchSiteSettings(context.client, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  const apiUrl = import.meta.env.IKEDA_API_URL?.trim() || process.env.IKEDA_API_URL?.trim() || '';
  const key = `${apiUrl}|${context.tenantId ?? ''}`;
  if (cachedSettingsKey !== key || !cachedSettingsPromise) {
    cachedSettingsKey = key;
    cachedSettingsPromise = fetchSiteSettings(context.client, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  return cachedSettingsPromise;
}

function buildPortfolioSettings(
  context: TenantRuntimeContext,
  remoteSettings: SiteSettings | null,
): { design: ResolvedPortfolioDesign; globalSeo: ResolvedGlobalSeo } {
  const envTheme = readEnvTheme();
  const blueprintSettings = blueprint.settings;

  if (!blueprintSettings) {
    return {
      design: {
        theme: context.theme,
        accentColor: null,
        faviconHref: withBase('/favicon.svg'),
        showThemeToggle: true,
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, MINIMAL_SEO_DEFAULTS, {
        allowHttpUrls: context.allowHttpUrls,
      }),
    };
  }

  const resolved = resolveSiteSettings(blueprintSettings, remoteSettings, {
    envFallbacks: envTheme ? { theme_preset: envTheme } : {},
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  const theme: SiteTheme =
    typeof resolved.theme_preset === 'string' && VALID_PORTFOLIO_THEMES.has(resolved.theme_preset)
      ? resolved.theme_preset
      : context.theme;

  // Only inject custom --accent CSS override when explicitly configured in remote site_settings
  // so curated light/dark preset accents in editorial.css remain intact in demo/default mode.
  const remoteAccent = sanitizeHexColor(remoteSettings?.values?.accent_color);
  const customCss = remoteAccent
    ? buildSafeCssVarsRule({
        '--accent': remoteAccent,
        '--accent-hover': `color-mix(in srgb, ${remoteAccent} 82%, var(--ink))`,
        '--accent-soft': `color-mix(in srgb, ${remoteAccent} 11%, transparent)`,
      })
    : null;

  const faviconHref =
    typeof resolved.favicon_url === 'string' && resolved.favicon_url
      ? resolved.favicon_url
      : withBase('/favicon.svg');

  const showThemeToggle = resolved.show_theme_toggle !== false;

  const globalSeo = extractGlobalSeoSettings(resolved, MINIMAL_SEO_DEFAULTS, {
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      accentColor: remoteAccent,
      faviconHref,
      showThemeToggle,
      customCss,
    },
    globalSeo,
  };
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
    const { design, globalSeo } = buildPortfolioSettings(context, null);
    return {
      context,
      siteStatus,
      siteName: 'Portafolio',
      design,
      globalSeo,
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
  let remoteSettings: SiteSettings | null = null;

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

    const [loadedSections, blogMod, galleryMod, loadedSettings] = await Promise.all([
      fetchSiteSections(context.client, loaderOptions),
      fetchBlogModule(context.client, loaderOptions),
      fetchGalleriesModule(context.client, loaderOptions),
      getCachedSiteSettings(context, siteStatus),
    ]);

    sections = loadedSections;
    articles = blogMod.items;
    blogStatus = blogMod.status;
    galleries = galleryMod.items;
    galleryStatus = galleryMod.status;
    remoteSettings = loadedSettings;
  }

  const { design, globalSeo } = buildPortfolioSettings(context, remoteSettings);
  const portfolio = extractPortfolioContent(sections, {
    allowHttpUrls: context.allowHttpUrls,
  });

  const siteName = portfolio.hero?.name || globalSeo.siteName || 'Portafolio';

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
    design,
    globalSeo,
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
