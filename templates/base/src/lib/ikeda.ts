import {
  buildSafeCssVarsRule,
  createDemoPublicOffers,
  createTenantClient,
  extractGlobalSeoSettings,
  fetchActiveOffersModule,
  fetchBlogArticleBySlug,
  fetchBlogArticles,
  fetchCatalogItems,
  fetchGalleries,
  fetchGalleryBySlug,
  fetchSiteSections,
  fetchSiteSettings,
  resolveSiteSettings,
  resolveSiteStatus,
  sanitizeHexColor,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type CatalogItemView,
  type GalleryDetail,
  type GallerySummary,
  type ModuleAvailability,
  type PublicActiveOffer,
  type ResolvedGlobalSeo,
  type SiteSectionsMap,
  type SiteSettings,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import { BASE_SEO_DEFAULTS, blueprint } from '../blueprint';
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
  return VALID_THEMES.has(raw) ? raw : undefined;
}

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
  const envTheme = readEnvTheme();
  const siteUrl = import.meta.env.SITE_URL?.trim() || process.env.SITE_URL?.trim() || undefined;
  const allowHttpUrls =
    (import.meta.env.ALLOW_HTTP_URLS ?? process.env.ALLOW_HTTP_URLS) === 'true';

  const theme: SiteTheme = envTheme ?? 'default';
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

export interface ResolvedBaseDesign {
  theme: SiteTheme;
  faviconHref: string;
  customCss: string | null;
}

export interface LoadedSiteBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  design: ResolvedBaseDesign;
  globalSeo: ResolvedGlobalSeo;
  sections: SiteSectionsMap;
  catalog: CatalogItemView[];
  offers: PublicActiveOffer[];
  offersStatus: ModuleAvailability;
  articles: BlogArticleSummary[];
  galleries: GallerySummary[];
  navItems: SiteNavigationItem[];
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

function buildBaseSettings(
  context: TenantRuntimeContext,
  remoteSettings: SiteSettings | null,
): { design: ResolvedBaseDesign; globalSeo: ResolvedGlobalSeo } {
  const envTheme = readEnvTheme();
  const blueprintSettings = blueprint.settings;

  if (!blueprintSettings) {
    return {
      design: {
        theme: context.theme,
        faviconHref: withBase('/favicon.svg'),
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, BASE_SEO_DEFAULTS, {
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
    typeof resolved.theme_preset === 'string' && VALID_THEMES.has(resolved.theme_preset)
      ? resolved.theme_preset
      : context.theme;

  const remotePrimary = sanitizeHexColor(remoteSettings?.values?.primary_color);
  const remoteAccent = sanitizeHexColor(remoteSettings?.values?.accent_color);

  const customCss = buildSafeCssVarsRule({
    ...(remotePrimary
      ? {
          '--kropy-color-primary': remotePrimary,
          '--kropy-color-primary-hover': `color-mix(in srgb, ${remotePrimary} 85%, black)`,
        }
      : {}),
    ...(remoteAccent ? { '--kropy-color-accent': remoteAccent } : {}),
  });

  const faviconHref =
    typeof resolved.favicon_url === 'string' && resolved.favicon_url
      ? resolved.favicon_url
      : withBase('/favicon.svg');

  const globalSeo = extractGlobalSeoSettings(resolved, BASE_SEO_DEFAULTS, {
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      faviconHref,
      customCss,
    },
    globalSeo,
  };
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
    const { design, globalSeo } = buildBaseSettings(context, null);
    return {
      context,
      siteStatus,
      siteName: 'Sitio Web',
      design,
      globalSeo,
      sections: {},
      catalog: [],
      offers: [],
      offersStatus: 'SUSPENDED',
      articles: [],
      galleries: [],
      navItems: [],
    };
  }

  let sections: SiteSectionsMap;
  let catalog: CatalogItemView[];
  let offers: PublicActiveOffer[];
  let offersStatus: ModuleAvailability;
  let articles: BlogArticleSummary[];
  let galleries: GallerySummary[];
  let remoteSettings: SiteSettings | null = null;

  if (!context.client && siteStatus.isDemoMode) {
    sections = DEMO_SECTIONS;
    catalog = DEMO_CATALOG;
    offers = createDemoPublicOffers({
      items: DEMO_CATALOG,
      timezone: 'America/Santiago',
      happyHourTargetScope: 'ITEMS',
    });
    offersStatus = 'ENABLED';
    articles = DEMO_ARTICLE_SUMMARIES;
    galleries = DEMO_GALLERIES;
  } else {
    const loaderOptions = {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    };

    const [loadedSections, loadedCatalog, loadedArticles, loadedGalleries, loadedSettings, offersMod] =
      await Promise.all([
        fetchSiteSections(context.client, loaderOptions),
        fetchCatalogItems(context.client, loaderOptions),
        fetchBlogArticles(context.client, loaderOptions),
        fetchGalleries(context.client, loaderOptions),
        getCachedSiteSettings(context, siteStatus),
        fetchActiveOffersModule(context.client, loaderOptions),
      ]);

    sections = loadedSections;
    catalog = loadedCatalog;
    articles = loadedArticles;
    galleries = loadedGalleries;
    remoteSettings = loadedSettings;
    offers = offersMod.items;
    offersStatus = offersMod.status;
  }

  const { design, globalSeo } = buildBaseSettings(context, remoteSettings);

  const heroTitle =
    typeof sections.hero?.title === 'string' && sections.hero.title.trim()
      ? sections.hero.title.trim()
      : globalSeo.siteName || 'Sitio Web';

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
    design,
    globalSeo,
    sections,
    catalog,
    offers,
    offersStatus,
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
