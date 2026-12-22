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
  formatMoney,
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
import { DARKROOM_SEO_DEFAULTS, blueprint } from '../blueprint';
import { withBase } from './base';
import {
  extractDarkroomContent,
  type DarkroomContent,
  type DarkroomOfferingItem,
} from './content';
import {
  DEMO_DARKROOM_ARTICLES,
  DEMO_DARKROOM_ARTICLE_SUMMARIES,
  DEMO_DARKROOM_CATALOG_ITEMS,
  DEMO_DARKROOM_GALLERIES,
  DEMO_DARKROOM_SECTIONS,
} from './demo-data';

const VALID_DARKROOM_THEMES = new Set(['darkroom-dark', 'darkroom-light']);

let cachedSettingsKey: string | null = null;
let cachedSettingsPromise: Promise<SiteSettings | null> | null = null;

function readEnvTheme(): string | undefined {
  const raw =
    import.meta.env.SITE_THEME?.trim().toLowerCase() ||
    process.env.SITE_THEME?.trim().toLowerCase() ||
    '';
  return VALID_DARKROOM_THEMES.has(raw) ? raw : undefined;
}

/**
 * Single point in @kropy/tpl-portfolio-darkroom where build-time env vars are read.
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

  const theme: SiteTheme = envTheme ?? 'darkroom-dark';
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

export interface DarkroomNavItem {
  label: string;
  href: string;
}

export interface ResolvedDarkroomDesign {
  theme: SiteTheme;
  accentColor: string | null;
  faviconHref: string;
  showThemeToggle: boolean;
  enableFanTilt: boolean;
  customCss: string | null;
}

export interface LoadedDarkroomBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  design: ResolvedDarkroomDesign;
  globalSeo: ResolvedGlobalSeo;
  content: DarkroomContent;
  galleries: GallerySummary[];
  galleryStatus: ModuleAvailability;
  articles: BlogArticleSummary[];
  blogStatus: ModuleAvailability;
  catalogItems: CatalogItemView[];
  catalogStatus: ModuleAvailability;
  effectiveOfferings: DarkroomOfferingItem[];
  navItems: DarkroomNavItem[];
}

async function getCachedSiteSettings(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
): Promise<SiteSettings | null> {
  if (!context.client || siteStatus.suspended) {
    return null;
  }

  if (!context.isProd) {
    return fetchSiteSettings(context.client, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  const key = `${context.tenantId ?? 'default'}|${context.siteUrl ?? ''}`;
  if (cachedSettingsKey !== key || !cachedSettingsPromise) {
    cachedSettingsKey = key;
    cachedSettingsPromise = fetchSiteSettings(context.client, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  return cachedSettingsPromise;
}

function buildDarkroomSettings(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  remoteSettings: SiteSettings | null,
): { design: ResolvedDarkroomDesign; globalSeo: ResolvedGlobalSeo } {
  const defaultFavicon = withBase('/favicon.svg');
  const envTheme = readEnvTheme();

  if (!blueprint.settings) {
    return {
      design: {
        theme: envTheme ?? 'darkroom-dark',
        accentColor: null,
        faviconHref: defaultFavicon,
        showThemeToggle: true,
        enableFanTilt: true,
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, DARKROOM_SEO_DEFAULTS, {
        allowHttpUrls: context.allowHttpUrls,
      }),
    };
  }

  const resolved = resolveSiteSettings(blueprint.settings, remoteSettings, {
    envFallbacks: envTheme ? { theme_preset: envTheme } : {},
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: true,
  });

  const theme: SiteTheme =
    typeof resolved.theme_preset === 'string' && VALID_DARKROOM_THEMES.has(resolved.theme_preset)
      ? resolved.theme_preset
      : 'darkroom-dark';

  const remoteAccent = sanitizeHexColor(remoteSettings?.values?.accent_color);
  const showThemeToggle =
    typeof resolved.show_theme_toggle === 'boolean' ? resolved.show_theme_toggle : true;
  const enableFanTilt =
    typeof resolved.enable_fan_tilt === 'boolean' ? resolved.enable_fan_tilt : true;
  const faviconHref =
    typeof resolved.favicon_url === 'string' ? resolved.favicon_url : defaultFavicon;

  const customCss =
    !siteStatus.suspended && remoteAccent
      ? buildSafeCssVarsRule({
          '--accent': remoteAccent,
          '--accent-hover': `color-mix(in srgb, ${remoteAccent} 84%, #000000)`,
          '--accent-text': `color-mix(in srgb, ${remoteAccent} 78%, #ffffff)`,
          '--accent-contrast': '#fffdf9',
          '--accent-soft': `color-mix(in srgb, ${remoteAccent} 16%, transparent)`,
        })
      : null;

  const globalSeo = extractGlobalSeoSettings(resolved, DARKROOM_SEO_DEFAULTS, {
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      accentColor: remoteAccent,
      faviconHref,
      showThemeToggle,
      enableFanTilt,
      customCss,
    },
    globalSeo,
  };
}

export async function loadDarkroomStatus(): Promise<{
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

function buildNavItems(
  content: DarkroomContent,
  options: {
    hasOfferings: boolean;
    hasGalleries: boolean;
    hasBlog: boolean;
    isHome?: boolean;
  },
): DarkroomNavItem[] {
  const prefix = options.isHome ? '' : withBase('/');
  const items: DarkroomNavItem[] = [];

  if (options.hasOfferings) {
    items.push({ label: 'Programas', href: `${prefix}#programas` });
  }
  if (options.hasGalleries) {
    items.push({ label: 'Portafolio', href: withBase('/galeria/') });
  }
  if (content.about) {
    items.push({ label: 'Nosotros', href: `${prefix}#nosotros` });
  }
  if (options.hasBlog) {
    items.push({ label: 'Diario', href: withBase('/blog/') });
  }
  if (content.contact) {
    items.push({ label: 'Contacto', href: `${prefix}#contacto` });
  }

  return items;
}

export async function loadDarkroomBundle(
  options: { isHome?: boolean } = {},
): Promise<LoadedDarkroomBundle> {
  const { context, siteStatus } = await loadDarkroomStatus();

  if (siteStatus.suspended) {
    const emptyContent = extractDarkroomContent({}, { allowHttpUrls: context.allowHttpUrls });
    const { design, globalSeo } = buildDarkroomSettings(context, siteStatus, null);
    return {
      context,
      siteStatus,
      siteName: 'Lumbre Estudio',
      design,
      globalSeo,
      content: emptyContent,
      galleries: [],
      galleryStatus: 'SUSPENDED',
      articles: [],
      blogStatus: 'SUSPENDED',
      catalogItems: [],
      catalogStatus: 'SUSPENDED',
      effectiveOfferings: [],
      navItems: [],
    };
  }

  let sections: SiteSectionsMap;
  let galleries: GallerySummary[];
  let galleryStatus: ModuleAvailability;
  let articles: BlogArticleSummary[];
  let blogStatus: ModuleAvailability;
  let catalogItems: CatalogItemView[];
  let catalogStatus: ModuleAvailability;
  let remoteSettings: SiteSettings | null = null;

  if (!context.client && siteStatus.isDemoMode) {
    sections = DEMO_DARKROOM_SECTIONS;
    galleries = DEMO_DARKROOM_GALLERIES;
    galleryStatus = galleries.length > 0 ? 'ENABLED' : 'EMPTY';
    articles = DEMO_DARKROOM_ARTICLE_SUMMARIES;
    blogStatus = articles.length > 0 ? 'ENABLED' : 'EMPTY';
    catalogItems = DEMO_DARKROOM_CATALOG_ITEMS;
    catalogStatus = catalogItems.length > 0 ? 'ENABLED' : 'EMPTY';
  } else {
    const loaderOptions = { siteStatus, allowHttpUrls: context.allowHttpUrls };
    const [loadedSections, loadedSettings, galleryMod, blogMod, catalogMod] = await Promise.all([
      fetchSiteSections(context.client, loaderOptions),
      getCachedSiteSettings(context, siteStatus),
      fetchGalleriesModule(context.client, loaderOptions),
      fetchBlogModule(context.client, { ...loaderOptions, limit: 24 }),
      fetchCatalogModule(context.client, { ...loaderOptions, limit: 24 }),
    ]);

    sections = loadedSections;
    remoteSettings = loadedSettings;
    galleries = galleryMod.items;
    galleryStatus = galleryMod.status;
    articles = blogMod.items;
    blogStatus = blogMod.status;
    catalogItems = catalogMod.items;
    catalogStatus = catalogMod.status;
  }

  const content = extractDarkroomContent(sections, { allowHttpUrls: context.allowHttpUrls });
  const { design, globalSeo } = buildDarkroomSettings(context, siteStatus, remoteSettings);
  const siteName = content.hero.brandSecondary
    ? `${content.hero.brandPrimary} ${content.hero.brandSecondary}`
    : content.hero.brandPrimary;

  // Prefer live `catalog` items when the module is active and has items;
  // degrade cleanly to `site_sections.offerings` otherwise.
  const effectiveOfferings: DarkroomOfferingItem[] =
    catalogStatus === 'ENABLED' && catalogItems.length > 0
      ? catalogItems.slice(0, 6).map((item) => ({
          title: item.name,
          description: item.description ?? '',
          priceLabel: formatMoney(item.base_price, item.currency),
          ctaLabel: 'Consultar',
          ctaHref: '#contacto',
        }))
      : (content.offerings?.items ?? []);

  const navItems = buildNavItems(content, {
    hasOfferings: effectiveOfferings.length > 0,
    hasGalleries: galleryStatus === 'ENABLED' && galleries.length > 0,
    hasBlog: blogStatus === 'ENABLED' && articles.length > 0,
    isHome: options.isHome,
  });

  return {
    context,
    siteStatus,
    siteName,
    design,
    globalSeo,
    content,
    galleries,
    galleryStatus,
    articles,
    blogStatus,
    catalogItems,
    catalogStatus,
    effectiveOfferings,
    navItems,
  };
}

export async function loadDarkroomGalleryDetail(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<GalleryDetail | null> {
  if (siteStatus.suspended) return null;
  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_DARKROOM_GALLERIES.find((g) => g.slug === slug) ?? null;
  }
  return fetchGalleryBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}

export async function loadDarkroomArticleDetail(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<BlogArticleDetail | null> {
  if (siteStatus.suspended) return null;
  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_DARKROOM_ARTICLES.find((a) => a.slug === slug) ?? null;
  }
  return fetchBlogArticleBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}
