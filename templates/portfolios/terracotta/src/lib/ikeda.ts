import {
  buildSafeCssVarsRule,
  createTenantClient,
  extractGlobalSeoSettings,
  fetchBlogArticleBySlug,
  fetchBlogModule,
  fetchCatalogModule,
  fetchGalleriesModule,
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
  type ResolvedGlobalSeo,
  type SiteSectionsMap,
  type SiteSettings,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import { TERRACOTTA_SEO_DEFAULTS, blueprint } from '../blueprint';
import { withBase } from './base';
import { extractTerracottaContent, type TerracottaContent } from './content';
import {
  DEMO_TERRACOTTA_ARTICLES,
  DEMO_TERRACOTTA_ARTICLE_SUMMARIES,
  DEMO_TERRACOTTA_CATALOG_ITEMS,
  DEMO_TERRACOTTA_GALLERIES,
  DEMO_TERRACOTTA_SECTIONS,
} from './demo-data';

const VALID_TERRACOTTA_THEMES = new Set(['terracotta-warm', 'terracotta-espresso']);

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
  return VALID_TERRACOTTA_THEMES.has(raw) ? raw : undefined;
}

/**
 * Single point in @kropy/tpl-portfolio-terracotta where build-time env vars are read.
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

  const theme: SiteTheme = envTheme ?? 'terracotta-warm';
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

export interface TerracottaNavItem {
  label: string;
  href: string;
}

export interface ResolvedTerracottaDesign {
  theme: SiteTheme;
  accentColor: string | null;
  faviconHref: string;
  showThemeToggle: boolean;
  showDecorativeAccents: boolean;
  customCss: string | null;
}

export interface TerracottaPageData {
  ctx: TenantRuntimeContext;
  siteStatus: SiteStatus;
  content: TerracottaContent;
  design: ResolvedTerracottaDesign;
  globalSeo: ResolvedGlobalSeo;
  galleries: GallerySummary[];
  galleryStatus: ModuleAvailability;
  articles: BlogArticleSummary[];
  blogStatus: ModuleAvailability;
  catalogItems: CatalogItemView[];
  catalogStatus: ModuleAvailability;
  navItems: TerracottaNavItem[];
}

export async function getTerracottaSiteStatus(ctx: TenantRuntimeContext): Promise<SiteStatus> {
  return resolveSiteStatus(ctx.client, {
    tenantId: ctx.tenantId,
    isProd: ctx.client ? ctx.isProd : false,
  });
}

async function getCachedSiteSettings(
  ctx: TenantRuntimeContext,
  siteStatus: SiteStatus,
): Promise<SiteSettings | null> {
  if (!ctx.client || siteStatus.suspended) {
    return null;
  }

  const cacheKey = `${ctx.tenantId ?? 'default'}:${ctx.siteUrl ?? ''}`;
  if (cachedSettingsKey === cacheKey && cachedSettingsPromise) {
    return cachedSettingsPromise;
  }

  cachedSettingsKey = cacheKey;
  cachedSettingsPromise = fetchSiteSettings(ctx.client, { siteStatus });
  return cachedSettingsPromise;
}

function buildTerracottaSettings(
  ctx: TenantRuntimeContext,
  siteStatus: SiteStatus,
  remoteSettings: SiteSettings | null,
): { design: ResolvedTerracottaDesign; globalSeo: ResolvedGlobalSeo } {
  const defaultFavicon = withBase('/favicon.svg');
  const envTheme = readEnvTheme();

  if (!blueprint.settings) {
    return {
      design: {
        theme: envTheme ?? 'terracotta-warm',
        accentColor: null,
        faviconHref: defaultFavicon,
        showThemeToggle: true,
        showDecorativeAccents: true,
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, TERRACOTTA_SEO_DEFAULTS, {
        allowHttpUrls: ctx.allowHttpUrls,
      }),
    };
  }

  const resolved = resolveSiteSettings(blueprint.settings, remoteSettings, {
    envFallbacks: {
      ...(envTheme ? { theme_preset: envTheme } : {}),
    },
    allowHttpUrls: ctx.allowHttpUrls,
    allowRelativeUrls: true,
  });

  const theme =
    typeof resolved.theme_preset === 'string' && VALID_TERRACOTTA_THEMES.has(resolved.theme_preset)
      ? resolved.theme_preset
      : 'terracotta-warm';

  const remoteAccent = sanitizeHexColor(remoteSettings?.values?.accent_color);
  const showThemeToggle =
    typeof resolved.show_theme_toggle === 'boolean' ? resolved.show_theme_toggle : true;
  const showDecorativeAccents =
    typeof resolved.show_decorative_accents === 'boolean'
      ? resolved.show_decorative_accents
      : true;
  const faviconHref =
    typeof resolved.favicon_url === 'string' ? resolved.favicon_url : defaultFavicon;

  // Only inject dynamic CSS overrides when tenant explicitly customized accent_color
  // and site is active (never inject custom tenant CSS on suspended pages).
  const customCss =
    !siteStatus.suspended && remoteAccent
      ? buildSafeCssVarsRule({
          '--accent': remoteAccent,
          '--accent-hover': `color-mix(in srgb, ${remoteAccent} 84%, var(--ink))`,
          '--accent-text': remoteAccent,
          '--accent-warm': `color-mix(in srgb, ${remoteAccent} 82%, #ffffff)`,
          '--accent-on-dark': `color-mix(in srgb, ${remoteAccent} 68%, #ffffff)`,
          '--accent-contrast': '#fffdf9',
          '--accent-soft': `color-mix(in srgb, ${remoteAccent} 13%, transparent)`,
          '--cta-bg': remoteAccent,
        })
      : null;

  const globalSeo = extractGlobalSeoSettings(resolved, TERRACOTTA_SEO_DEFAULTS, {
    allowHttpUrls: ctx.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      accentColor: remoteAccent,
      faviconHref,
      showThemeToggle,
      showDecorativeAccents,
      customCss,
    },
    globalSeo,
  };
}

export function buildTerracottaNavItems(
  content: TerracottaContent,
  options: {
    hasGalleries: boolean;
    hasBlog: boolean;
    hasCatalog: boolean;
    isHome?: boolean;
  },
): TerracottaNavItem[] {
  const prefix = options.isHome ? '' : withBase('/');
  const items: TerracottaNavItem[] = [{ label: 'Inicio', href: withBase('/') }];

  if (content.about) {
    items.push({ label: 'Sobre mí', href: `${prefix}#sobre-mi` });
  }
  if (content.services) {
    items.push({ label: 'Servicios', href: `${prefix}#servicios` });
  }
  if (options.hasCatalog) {
    items.push({ label: 'Paquetes', href: `${prefix}#paquetes` });
  }
  if (options.hasGalleries) {
    items.push({ label: 'Portafolio', href: withBase('/galeria/') });
  }
  if (content.testimonials) {
    items.push({ label: 'Testimonios', href: `${prefix}#testimonios` });
  }
  if (options.hasBlog) {
    items.push({ label: 'Diario', href: withBase('/blog/') });
  }
  if (content.ctaBanner || content.contact) {
    items.push({ label: 'Contacto', href: `${prefix}#contacto` });
  }

  return items;
}

export async function loadTerracottaPageData(
  options: { isHome?: boolean } = {},
): Promise<TerracottaPageData> {
  const ctx = getTenantContext();
  const siteStatus = await getTerracottaSiteStatus(ctx);

  if (siteStatus.suspended) {
    const emptyContent = extractTerracottaContent({}, { allowHttpUrls: ctx.allowHttpUrls });
    const { design, globalSeo } = buildTerracottaSettings(ctx, siteStatus, null);
    return {
      ctx,
      siteStatus,
      content: emptyContent,
      design,
      globalSeo,
      galleries: [],
      galleryStatus: 'SUSPENDED',
      articles: [],
      blogStatus: 'SUSPENDED',
      catalogItems: [],
      catalogStatus: 'SUSPENDED',
      navItems: [],
    };
  }

  if (!ctx.client) {
    // Demo mode without API credentials
    const content = extractTerracottaContent(DEMO_TERRACOTTA_SECTIONS, {
      allowHttpUrls: ctx.allowHttpUrls,
    });
    const { design, globalSeo } = buildTerracottaSettings(ctx, siteStatus, null);
    const galleries = DEMO_TERRACOTTA_GALLERIES;
    const articles = DEMO_TERRACOTTA_ARTICLE_SUMMARIES;
    const catalogItems = DEMO_TERRACOTTA_CATALOG_ITEMS;

    return {
      ctx,
      siteStatus,
      content,
      design,
      globalSeo,
      galleries,
      galleryStatus: galleries.length > 0 ? 'ENABLED' : 'EMPTY',
      articles,
      blogStatus: articles.length > 0 ? 'ENABLED' : 'EMPTY',
      catalogItems,
      catalogStatus: catalogItems.length > 0 ? 'ENABLED' : 'EMPTY',
      navItems: buildTerracottaNavItems(content, {
        hasGalleries: galleries.length > 0,
        hasBlog: articles.length > 0,
        hasCatalog: catalogItems.length > 0,
        isHome: options.isHome,
      }),
    };
  }

  const [sections, remoteSettings, galleryResult, blogResult, catalogResult] = await Promise.all([
    fetchSiteSections(ctx.client, { siteStatus, allowHttpUrls: ctx.allowHttpUrls }),
    getCachedSiteSettings(ctx, siteStatus),
    fetchGalleriesModule(ctx.client, { siteStatus, allowHttpUrls: ctx.allowHttpUrls }),
    fetchBlogModule(ctx.client, { siteStatus, allowHttpUrls: ctx.allowHttpUrls, limit: 24 }),
    fetchCatalogModule(ctx.client, { siteStatus, allowHttpUrls: ctx.allowHttpUrls, limit: 24 }),
  ]);

  const effectiveSections: SiteSectionsMap = sections;
  const content = extractTerracottaContent(effectiveSections, {
    allowHttpUrls: ctx.allowHttpUrls,
  });
  const { design, globalSeo } = buildTerracottaSettings(ctx, siteStatus, remoteSettings);

  return {
    ctx,
    siteStatus,
    content,
    design,
    globalSeo,
    galleries: galleryResult.items,
    galleryStatus: galleryResult.status,
    articles: blogResult.items,
    blogStatus: blogResult.status,
    catalogItems: catalogResult.items,
    catalogStatus: catalogResult.status,
    navItems: buildTerracottaNavItems(content, {
      hasGalleries: galleryResult.status === 'ENABLED' && galleryResult.items.length > 0,
      hasBlog: blogResult.status === 'ENABLED' && blogResult.items.length > 0,
      hasCatalog: catalogResult.status === 'ENABLED' && catalogResult.items.length > 0,
      isHome: options.isHome,
    }),
  };
}

export async function loadTerracottaGalleryDetail(
  ctx: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<GalleryDetail | null> {
  if (siteStatus.suspended) return null;
  if (!ctx.client) {
    return DEMO_TERRACOTTA_GALLERIES.find((g) => g.slug === slug) ?? null;
  }
  return fetchGalleryBySlug(ctx.client, slug, {
    siteStatus,
    allowHttpUrls: ctx.allowHttpUrls,
  });
}

export async function loadTerracottaArticleDetail(
  ctx: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<BlogArticleDetail | null> {
  if (siteStatus.suspended) return null;
  if (!ctx.client) {
    return DEMO_TERRACOTTA_ARTICLES.find((a) => a.slug === slug) ?? null;
  }
  return fetchBlogArticleBySlug(ctx.client, slug, {
    siteStatus,
    allowHttpUrls: ctx.allowHttpUrls,
  });
}
