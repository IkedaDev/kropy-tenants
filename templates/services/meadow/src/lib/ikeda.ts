import type { PublicActiveOffer } from '@ikedadev/sdk';
import {
  buildSafeCssVarsRule,
  createTenantClient,
  extractGlobalSeoSettings,
  fetchActiveOffersModule,
  fetchBlogArticleBySlug,
  fetchBlogModule,
  fetchCatalogModule,
  fetchGalleriesModule,
  fetchGalleryBySlug,
  fetchPublicCalendarsModule,
  fetchSiteSections,
  fetchSiteSettings,
  formatMoney,
  resolveSiteSettings,
  resolveSiteStatus,
  sanitizeHexColor,
  sanitizeSafeUrl,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type CatalogItemView,
  type GalleryDetail,
  type GallerySummary,
  type ModuleAvailability,
  type PublicCalendarSummary,
  type ResolvedGlobalSeo,
  type SiteSectionsMap,
  type SiteSettings,
  type SiteStatus,
  type SiteTheme,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';
import { MEADOW_SEO_DEFAULTS, blueprint } from '../blueprint';
import { withBase } from './base';
import {
  extractMeadowContent,
  type MeadowContent,
  type MeadowServiceItem,
  type MeadowTone,
} from './content';
import {
  DEMO_MEADOW_ARTICLES,
  DEMO_MEADOW_ARTICLE_SUMMARIES,
  DEMO_MEADOW_CALENDARS,
  DEMO_MEADOW_CATALOG_ITEMS,
  DEMO_MEADOW_GALLERIES,
  DEMO_MEADOW_SECTIONS,
} from './demo-data';

const VALID_MEADOW_THEMES = new Set(['meadow-light', 'meadow-dark']);
const SERVICE_TONES: MeadowTone[] = ['mint', 'coral', 'amber', 'sky'];
const SERVICE_ICONS = ['heart', 'syringe', 'tooth', 'bowl', 'paw', 'stethoscope'];

let cachedSettingsKey: string | null = null;
let cachedSettingsPromise: Promise<SiteSettings | null> | null = null;

function readEnvTheme(): string | undefined {
  const raw =
    import.meta.env.SITE_THEME?.trim().toLowerCase() ||
    process.env.SITE_THEME?.trim().toLowerCase() ||
    '';
  return VALID_MEADOW_THEMES.has(raw) ? raw : undefined;
}

function readPublicApiUrl(allowHttp: boolean): string | null {
  const raw =
    import.meta.env.PUBLIC_API_URL?.trim() || process.env.PUBLIC_API_URL?.trim() || '';
  if (!raw) return null;
  const safe = sanitizeSafeUrl(raw, { allowHttp, allowRelative: false });
  return safe ? safe.replace(/\/+$/, '') : null;
}

function readPublicCalendarId(): string | null {
  const raw =
    import.meta.env.PUBLIC_CALENDAR_ID?.trim() || process.env.PUBLIC_CALENDAR_ID?.trim() || '';
  return raw || null;
}

/**
 * Single point in `@kropy/tpl-services-meadow` where build-time env vars are read.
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

  const theme: SiteTheme = envTheme ?? 'meadow-light';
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

export interface MeadowNavItem {
  label: string;
  href: string;
}

export interface ResolvedMeadowDesign {
  theme: SiteTheme;
  primaryColor: string | null;
  accentColor: string | null;
  faviconHref: string;
  showThemeToggle: boolean;
  enableOrganicShapes: boolean;
  showBooking: boolean;
  customCss: string | null;
}

export interface ResolvedBookingConfig {
  enabled: boolean;
  status: ModuleAvailability;
  isDemoMode: boolean;
  publicApiUrl: string | null;
  calendarId: string | null;
  calendarName: string;
  timezone: string;
  slotDurationMinutes: number;
  workingHours: Record<string, unknown> | null;
}

export interface LoadedMeadowBundle {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  siteName: string;
  design: ResolvedMeadowDesign;
  globalSeo: ResolvedGlobalSeo;
  content: MeadowContent;
  galleries: GallerySummary[];
  galleryStatus: ModuleAvailability;
  articles: BlogArticleSummary[];
  blogStatus: ModuleAvailability;
  catalogItems: CatalogItemView[];
  catalogStatus: ModuleAvailability;
  serviceItems: MeadowServiceItem[];
  productItems: CatalogItemView[];
  offers: PublicActiveOffer[];
  offersStatus: ModuleAvailability;
  booking: ResolvedBookingConfig;
  navItems: MeadowNavItem[];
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

function buildMeadowSettings(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  remoteSettings: SiteSettings | null,
): { design: ResolvedMeadowDesign; globalSeo: ResolvedGlobalSeo } {
  const defaultFavicon = withBase('/favicon.svg');
  const envTheme = readEnvTheme();

  if (!blueprint.settings) {
    return {
      design: {
        theme: envTheme ?? 'meadow-light',
        primaryColor: null,
        accentColor: null,
        faviconHref: defaultFavicon,
        showThemeToggle: true,
        enableOrganicShapes: true,
        showBooking: true,
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, MEADOW_SEO_DEFAULTS, {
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
    typeof resolved.theme_preset === 'string' && VALID_MEADOW_THEMES.has(resolved.theme_preset)
      ? resolved.theme_preset
      : 'meadow-light';

  const remotePrimary = sanitizeHexColor(remoteSettings?.values?.primary_color);
  const remoteAccent = sanitizeHexColor(remoteSettings?.values?.accent_color);
  const showThemeToggle =
    typeof resolved.show_theme_toggle === 'boolean' ? resolved.show_theme_toggle : true;
  const enableOrganicShapes =
    typeof resolved.enable_organic_shapes === 'boolean' ? resolved.enable_organic_shapes : true;
  const showBooking =
    typeof resolved.show_booking === 'boolean' ? resolved.show_booking : true;
  const faviconHref =
    typeof resolved.favicon_url === 'string' ? resolved.favicon_url : defaultFavicon;

  const cssVars: Record<string, string> = {};
  if (!siteStatus.suspended && remotePrimary) {
    cssVars['--primary'] = remotePrimary;
    cssVars['--primary-hover'] = `color-mix(in srgb, ${remotePrimary} 84%, #000000)`;
    cssVars['--primary-soft'] = `color-mix(in srgb, ${remotePrimary} 14%, transparent)`;
  }
  if (!siteStatus.suspended && remoteAccent) {
    cssVars['--accent'] = remoteAccent;
    cssVars['--accent-hover'] = `color-mix(in srgb, ${remoteAccent} 84%, #000000)`;
    cssVars['--accent-soft'] = `color-mix(in srgb, ${remoteAccent} 14%, transparent)`;
  }

  const customCss =
    Object.keys(cssVars).length > 0 ? buildSafeCssVarsRule(cssVars) : null;

  const globalSeo = extractGlobalSeoSettings(resolved, MEADOW_SEO_DEFAULTS, {
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      primaryColor: remotePrimary,
      accentColor: remoteAccent,
      faviconHref,
      showThemeToggle,
      enableOrganicShapes,
      showBooking,
      customCss,
    },
    globalSeo,
  };
}

export async function loadMeadowStatus(): Promise<{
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

function mapCatalogServices(items: CatalogItemView[]): MeadowServiceItem[] {
  return items
    .filter((item) => item.item_type === 'SERVICE')
    .slice(0, 6)
    .map((item, idx) => {
      const meta = item.metadata ?? {};
      const iconKey =
        typeof meta.icon_key === 'string' && meta.icon_key.trim()
          ? meta.icon_key.trim().toLowerCase()
          : (SERVICE_ICONS[idx % SERVICE_ICONS.length] ?? 'heart');
      const rawTone = typeof meta.tone === 'string' ? meta.tone.trim().toLowerCase() : '';
      const tone: MeadowTone =
        rawTone === 'mint' || rawTone === 'coral' || rawTone === 'sky' || rawTone === 'amber'
          ? rawTone
          : (SERVICE_TONES[idx % SERVICE_TONES.length] ?? 'mint');

      return {
        id: item.id,
        iconKey,
        title: item.name,
        description: item.description ?? '',
        durationMinutes: item.duration_minutes,
        durationLabel: item.duration_minutes ? `${item.duration_minutes} min` : '',
        priceLabel: item.base_price > 0 ? formatMoney(item.base_price, item.currency) : '',
        basePrice: item.base_price,
        currency: item.currency || 'CLP',
        categoryId: null,
        tone,
      };
    });
}

function buildNavItems(
  content: MeadowContent,
  options: {
    hasServices: boolean;
    hasProducts: boolean;
    hasGalleries: boolean;
    hasBlog: boolean;
    hasBooking: boolean;
    isHome?: boolean;
  },
): MeadowNavItem[] {
  const prefix = options.isHome ? '' : withBase('/');
  const items: MeadowNavItem[] = [];

  if (options.hasServices) {
    items.push({ label: 'Servicios', href: `${prefix}#servicios` });
  }
  if (options.hasProducts) {
    items.push({ label: 'Tienda', href: `${prefix}#catalogo` });
  }
  if (content.about) {
    items.push({ label: 'Nosotros', href: `${prefix}#nosotros` });
  }
  if (options.hasGalleries) {
    items.push({ label: 'Galería', href: withBase('/galeria/') });
  }
  if (options.hasBlog) {
    items.push({ label: 'Recursos', href: withBase('/blog/') });
  }
  if (content.contact) {
    items.push({ label: 'Contacto', href: `${prefix}#contacto` });
  }

  return items;
}

export async function loadMeadowBundle(
  options: { isHome?: boolean } = {},
): Promise<LoadedMeadowBundle> {
  const { context, siteStatus } = await loadMeadowStatus();

  if (siteStatus.suspended) {
    const emptyContent = extractMeadowContent({}, { allowHttpUrls: context.allowHttpUrls });
    const { design, globalSeo } = buildMeadowSettings(context, siteStatus, null);
    return {
      context,
      siteStatus,
      siteName: 'Clínica Brisa',
      design,
      globalSeo,
      content: emptyContent,
      galleries: [],
      galleryStatus: 'SUSPENDED',
      articles: [],
      blogStatus: 'SUSPENDED',
      catalogItems: [],
      catalogStatus: 'SUSPENDED',
      serviceItems: [],
      productItems: [],
      offers: [],
      offersStatus: 'SUSPENDED',
      booking: {
        enabled: false,
        status: 'SUSPENDED',
        isDemoMode: false,
        publicApiUrl: null,
        calendarId: null,
        calendarName: 'Agenda',
        timezone: 'America/Santiago',
        slotDurationMinutes: 30,
        workingHours: null,
      },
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
  let calendars: PublicCalendarSummary[];
  let calendarStatus: ModuleAvailability;
  let offers: PublicActiveOffer[];
  let offersStatus: ModuleAvailability;
  let remoteSettings: SiteSettings | null = null;

  if (!context.client && siteStatus.isDemoMode) {
    sections = DEMO_MEADOW_SECTIONS;
    galleries = DEMO_MEADOW_GALLERIES;
    galleryStatus = galleries.length > 0 ? 'ENABLED' : 'EMPTY';
    articles = DEMO_MEADOW_ARTICLE_SUMMARIES;
    blogStatus = articles.length > 0 ? 'ENABLED' : 'EMPTY';
    catalogItems = DEMO_MEADOW_CATALOG_ITEMS;
    catalogStatus = catalogItems.length > 0 ? 'ENABLED' : 'EMPTY';
    calendars = DEMO_MEADOW_CALENDARS;
    calendarStatus = 'ENABLED';
    offers = [];
    offersStatus = 'ENABLED';
  } else {
    const loaderOptions = { siteStatus, allowHttpUrls: context.allowHttpUrls };
    const [
      loadedSections,
      loadedSettings,
      galleryMod,
      blogMod,
      catalogMod,
      calendarMod,
      offersMod,
    ] = await Promise.all([
      fetchSiteSections(context.client, loaderOptions),
      getCachedSiteSettings(context, siteStatus),
      fetchGalleriesModule(context.client, loaderOptions),
      fetchBlogModule(context.client, { ...loaderOptions, limit: 24 }),
      fetchCatalogModule(context.client, { ...loaderOptions, limit: 48 }),
      fetchPublicCalendarsModule(context.client, loaderOptions),
      fetchActiveOffersModule(context.client, loaderOptions),
    ]);

    sections = loadedSections;
    remoteSettings = loadedSettings;
    galleries = galleryMod.items;
    galleryStatus = galleryMod.status;
    articles = blogMod.items;
    blogStatus = blogMod.status;
    catalogItems = catalogMod.items;
    catalogStatus = catalogMod.status;
    calendars = calendarMod.items;
    calendarStatus = calendarMod.status;
    offers = offersMod.items;
    offersStatus = offersMod.status;
  }

  const content = extractMeadowContent(sections, { allowHttpUrls: context.allowHttpUrls });
  const { design, globalSeo } = buildMeadowSettings(context, siteStatus, remoteSettings);
  const siteName = content.hero.brandName;

  const catalogServices =
    catalogStatus === 'ENABLED' ? mapCatalogServices(catalogItems) : [];
  const serviceItems =
    catalogServices.length > 0 ? catalogServices : content.servicesIntro.fallbackItems;

  const productItems =
    catalogStatus === 'ENABLED'
      ? catalogItems.filter((item) => item.item_type !== 'SERVICE').slice(0, 8)
      : [];

  // Resolve public availability calendar
  const explicitCalendarId = readPublicCalendarId() ?? content.bookingBanner?.calendarId ?? null;
  const matchedCalendar = explicitCalendarId
    ? calendars.find((c) => c.id === explicitCalendarId) ?? calendars[0] ?? null
    : calendars[0] ?? null;

  const resolvedCalendarId = explicitCalendarId ?? matchedCalendar?.id ?? null;
  const publicApiUrl = readPublicApiUrl(context.allowHttpUrls === true);
  const isStrictDemoMode = Boolean(!context.client && siteStatus.isDemoMode);
  const bookingEnabled =
    design.showBooking &&
    calendarStatus !== 'DISABLED' &&
    Boolean(
      isStrictDemoMode ||
        (calendarStatus === 'ENABLED' && resolvedCalendarId) ||
        explicitCalendarId,
    );

  const booking: ResolvedBookingConfig = {
    enabled: bookingEnabled,
    status: bookingEnabled ? 'ENABLED' : calendarStatus,
    isDemoMode: isStrictDemoMode,
    publicApiUrl,
    calendarId: resolvedCalendarId,
    calendarName: matchedCalendar?.name ?? 'Agenda de disponibilidad',
    timezone: matchedCalendar?.timezone ?? 'America/Santiago',
    slotDurationMinutes: content.bookingBanner?.slotDurationMinutes ?? 30,
    workingHours: matchedCalendar?.working_hours ?? null,
  };

  const navItems = buildNavItems(content, {
    hasServices: serviceItems.length > 0,
    hasProducts: productItems.length > 0,
    hasGalleries: galleryStatus === 'ENABLED' && galleries.length > 0,
    hasBlog: blogStatus === 'ENABLED' && articles.length > 0,
    hasBooking: booking.enabled,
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
    serviceItems,
    productItems,
    offers,
    offersStatus,
    booking,
    navItems,
  };
}

export async function loadMeadowGalleryDetail(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<GalleryDetail | null> {
  if (siteStatus.suspended) return null;
  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_MEADOW_GALLERIES.find((g) => g.slug === slug) ?? null;
  }
  return fetchGalleryBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}

export async function loadMeadowArticleDetail(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  slug: string,
): Promise<BlogArticleDetail | null> {
  if (siteStatus.suspended) return null;
  if (!context.client && siteStatus.isDemoMode) {
    return DEMO_MEADOW_ARTICLES.find((a) => a.slug === slug) ?? null;
  }
  return fetchBlogArticleBySlug(context.client, slug, {
    siteStatus,
    allowHttpUrls: context.allowHttpUrls,
  });
}
