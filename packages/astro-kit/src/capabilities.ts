import {
  fetchActiveOffersModule,
  fetchBlogModule,
  fetchCatalogModule,
  fetchGalleriesModule,
  fetchPublicWebCalendarsModule,
  fetchSiteSections,
  type ModuleAvailability,
} from './loaders.js';
import type { SiteModuleId } from './manifest.js';
import { createDemoPublicOffers, type PublicActiveOffer } from './offers.js';
import {
  buildCanonicalThemeVars,
  buildSafeCssVarsRule,
  fetchSiteSettings,
  resolveSiteSettings,
  sanitizeHexColor,
  type SiteSettings,
  type SiteSettingsBlueprint,
} from './site-settings.js';
import type {
  BlogArticleSummary,
  CalendarWhatsappMode,
  CatalogItemView,
  GallerySummary,
  PublicWebCalendarSummary,
  SiteSectionsMap,
  SiteStatus,
  SiteTheme,
  TenantRuntimeContext,
} from './types.js';
import {
  extractGlobalSeoSettings,
  type GlobalSeoDefaults,
  type ResolvedGlobalSeo,
} from './utils/seo.js';
import { withBase } from './utils/url.js';

export interface SiteNavigationItem {
  label: string;
  href: string;
  module?: SiteModuleId | 'home';
}

export interface ResolvedSiteDesign {
  theme: SiteTheme;
  colorMode: 'light' | 'dark';
  primaryColor: string | null;
  accentColor: string | null;
  backgroundColor: string | null;
  faviconHref: string;
  showThemeToggle: boolean;
  customCss: string | null;
  resolvedSettings: Record<string, unknown>;
}

export interface BookingCapabilityState {
  status: ModuleAvailability;
  enabled: boolean;
  whatsappMode: CalendarWhatsappMode;
  calendars: PublicWebCalendarSummary[];
  timezone: string;
  slotDurationMinutes: number;
}

export interface TenantCapabilities {
  context: TenantRuntimeContext;
  siteStatus: SiteStatus;
  isDemoMode: boolean;
  siteName: string;
  globalSeo: ResolvedGlobalSeo;
  design: ResolvedSiteDesign;
  modules: {
    sections: { status: ModuleAvailability; data: SiteSectionsMap };
    catalog: { status: ModuleAvailability; items: CatalogItemView[] };
    offers: { status: ModuleAvailability; items: PublicActiveOffer[] };
    blog: { status: ModuleAvailability; items: BlogArticleSummary[] };
    gallery: { status: ModuleAvailability; items: GallerySummary[] };
    booking: BookingCapabilityState;
  };
  navItems: SiteNavigationItem[];
}

export interface DemoCapabilitiesData {
  sections?: SiteSectionsMap;
  catalog?: CatalogItemView[];
  offers?: PublicActiveOffer[];
  articles?: BlogArticleSummary[];
  galleries?: GallerySummary[];
  calendars?: PublicWebCalendarSummary[];
  whatsappMode?: CalendarWhatsappMode;
  timezone?: string;
  slotDurationMinutes?: number;
}

export interface ResolveTenantCapabilitiesOptions {
  siteStatus: SiteStatus;
  blueprintSettings?: SiteSettingsBlueprint | null;
  /** Optional pre-fetched settings (e.g. from per-build cache in the app layer). */
  remoteSettings?: SiteSettings | null;
  /** Set to true when the caller already attempted fetching `remoteSettings`. */
  hasPreloadedSettings?: boolean;
  seoDefaults: GlobalSeoDefaults;
  envFallbacks?: Record<string, unknown>;
  demoData?: DemoCapabilitiesData;
  baseUrl?: string;
  /** Modules supported by this site. Only listed modules are fetched from the API. */
  supportedModules?: SiteModuleId[];
  defaultTheme?: SiteTheme;
  validThemes?: readonly string[];
  darkThemes?: readonly string[];
  defaultSiteName?: string;
  defaultFaviconPath?: string;
  isHome?: boolean;
  /** Optional callback to add template-specific CSS variable aliases alongside `--kropy-*`. */
  extraCssVars?: (input: {
    primaryColor: string | null;
    accentColor: string | null;
    backgroundColor: string | null;
    resolvedSettings: Record<string, unknown>;
  }) => Record<string, string | null | undefined>;
  /** Optional custom navigation builder overriding the default capability-driven nav. */
  buildNavItems?: (capabilities: Omit<TenantCapabilities, 'navItems'>) => SiteNavigationItem[];
}

function buildDefaultNavItems(
  cap: Omit<TenantCapabilities, 'navItems'>,
  baseUrl: string,
  isHome: boolean,
): SiteNavigationItem[] {
  if (cap.siteStatus.suspended) return [];

  const homeHref = withBase('/', baseUrl);
  const anchorPrefix = isHome ? '' : homeHref;
  const items: SiteNavigationItem[] = [{ label: 'Inicio', href: homeHref, module: 'home' }];

  if (cap.modules.sections.data.about) {
    items.push({ label: 'Nosotros', href: `${anchorPrefix}#nosotros`, module: 'sections' });
  }
  if (cap.modules.catalog.status === 'ENABLED' && cap.modules.catalog.items.length > 0) {
    items.push({ label: 'Servicios', href: `${anchorPrefix}#servicios`, module: 'catalog' });
  }
  if (cap.modules.gallery.status === 'ENABLED' && cap.modules.gallery.items.length > 0) {
    items.push({ label: 'Galería', href: withBase('/galeria/', baseUrl), module: 'gallery' });
  }
  if (cap.modules.blog.status === 'ENABLED' && cap.modules.blog.items.length > 0) {
    items.push({ label: 'Blog', href: withBase('/blog/', baseUrl), module: 'blog' });
  }
  if (cap.modules.booking.enabled) {
    items.push({ label: 'Agendar', href: withBase('/agendar/', baseUrl), module: 'booking' });
  }
  if (cap.modules.sections.data.contact) {
    items.push({ label: 'Contacto', href: `${anchorPrefix}#contacto`, module: 'sections' });
  }

  return items;
}

function resolveDesignAndSeo(
  context: TenantRuntimeContext,
  siteStatus: SiteStatus,
  remoteSettings: SiteSettings | null,
  options: ResolveTenantCapabilitiesOptions,
): { design: ResolvedSiteDesign; globalSeo: ResolvedGlobalSeo } {
  const baseUrl = options.baseUrl ?? '/';
  const defaultTheme = options.defaultTheme ?? context.theme ?? 'default';
  const defaultFaviconHref = withBase(options.defaultFaviconPath ?? '/favicon.svg', baseUrl);
  const validThemesSet = options.validThemes ? new Set(options.validThemes) : null;
  const darkThemesSet = new Set(options.darkThemes ?? []);

  const resolvedSettings = options.blueprintSettings
    ? resolveSiteSettings(options.blueprintSettings, remoteSettings, {
        envFallbacks: options.envFallbacks,
        allowHttpUrls: context.allowHttpUrls,
        allowRelativeUrls: true,
      })
    : {};

  const candidateTheme =
    typeof resolvedSettings.theme_preset === 'string' && resolvedSettings.theme_preset.trim()
      ? resolvedSettings.theme_preset.trim()
      : defaultTheme;
  const theme: SiteTheme =
    validThemesSet && !validThemesSet.has(candidateTheme) ? defaultTheme : candidateTheme;

  const isDarkTheme = darkThemesSet.has(theme) || /(?:^|-)dark$|(?:^|-)espresso$/i.test(theme);
  const colorMode: 'light' | 'dark' = isDarkTheme ? 'dark' : 'light';

  const primaryColor = sanitizeHexColor(remoteSettings?.values?.primary_color);
  const accentColor = sanitizeHexColor(remoteSettings?.values?.accent_color);
  const backgroundColor = sanitizeHexColor(remoteSettings?.values?.background_color);

  const showThemeToggle =
    typeof resolvedSettings.show_theme_toggle === 'boolean'
      ? resolvedSettings.show_theme_toggle
      : false;

  const faviconHref =
    typeof resolvedSettings.favicon_url === 'string' && resolvedSettings.favicon_url
      ? resolvedSettings.favicon_url
      : defaultFaviconHref;

  let customCss: string | null = null;
  if (!siteStatus.suspended) {
    const extraVars = options.extraCssVars
      ? options.extraCssVars({
          primaryColor,
          accentColor,
          backgroundColor,
          resolvedSettings,
        })
      : undefined;

    const canonicalVars = buildCanonicalThemeVars({
      primaryColor,
      accentColor,
      backgroundColor,
      extraVars,
    });
    customCss = buildSafeCssVarsRule(canonicalVars);
  }

  const globalSeo = extractGlobalSeoSettings(resolvedSettings, options.seoDefaults, {
    allowHttpUrls: context.allowHttpUrls,
    allowRelativeUrls: false,
  });

  return {
    design: {
      theme,
      colorMode,
      primaryColor,
      accentColor,
      backgroundColor,
      faviconHref,
      showThemeToggle,
      customCss,
      resolvedSettings,
    },
    globalSeo,
  };
}

/**
 * Stateless, request-safe capability resolver for Kropy sites.
 * Reads zero env vars and holds zero global state (ready for Phase 3 SSR `edge-engine`).
 */
export async function resolveTenantCapabilities(
  context: TenantRuntimeContext,
  options: ResolveTenantCapabilitiesOptions,
): Promise<TenantCapabilities> {
  const { siteStatus } = options;
  const baseUrl = options.baseUrl ?? '/';
  const isHome = options.isHome ?? false;
  const isDemoMode = Boolean(!context.client && siteStatus.isDemoMode);
  const supported = new Set<SiteModuleId>(
    options.supportedModules ?? ['sections', 'catalog', 'offers', 'blog', 'gallery'],
  );

  if (siteStatus.suspended) {
    const { design, globalSeo } = resolveDesignAndSeo(context, siteStatus, null, options);
    return {
      context,
      siteStatus,
      isDemoMode: false,
      siteName: options.defaultSiteName ?? 'Sitio Web',
      globalSeo,
      design,
      modules: {
        sections: { status: 'SUSPENDED', data: {} },
        catalog: { status: 'SUSPENDED', items: [] },
        offers: { status: 'SUSPENDED', items: [] },
        blog: { status: 'SUSPENDED', items: [] },
        gallery: { status: 'SUSPENDED', items: [] },
        booking: {
          status: 'SUSPENDED',
          enabled: false,
          whatsappMode: 'GENERAL',
          calendars: [],
          timezone: 'America/Santiago',
          slotDurationMinutes: 30,
        },
      },
      navItems: [],
    };
  }

  let sections: SiteSectionsMap = {};
  let sectionsStatus: ModuleAvailability = 'DISABLED';
  let catalogItems: CatalogItemView[] = [];
  let catalogStatus: ModuleAvailability = 'DISABLED';
  let offers: PublicActiveOffer[] = [];
  let offersStatus: ModuleAvailability = 'DISABLED';
  let articles: BlogArticleSummary[] = [];
  let blogStatus: ModuleAvailability = 'DISABLED';
  let galleries: GallerySummary[] = [];
  let galleryStatus: ModuleAvailability = 'DISABLED';
  let calendars: PublicWebCalendarSummary[] = [];
  let bookingStatus: ModuleAvailability = 'DISABLED';
  let whatsappMode: CalendarWhatsappMode = 'GENERAL';
  let remoteSettings: SiteSettings | null = options.remoteSettings ?? null;

  if (isDemoMode) {
    const demo = options.demoData ?? {};
    if (supported.has('sections')) {
      sections = demo.sections ?? {};
      sectionsStatus = Object.keys(sections).length > 0 ? 'ENABLED' : 'EMPTY';
    }
    if (supported.has('catalog')) {
      catalogItems = demo.catalog ?? [];
      catalogStatus = catalogItems.length > 0 ? 'ENABLED' : 'EMPTY';
    }
    if (supported.has('blog')) {
      articles = demo.articles ?? [];
      blogStatus = articles.length > 0 ? 'ENABLED' : 'EMPTY';
    }
    if (supported.has('gallery')) {
      galleries = demo.galleries ?? [];
      galleryStatus = galleries.length > 0 ? 'ENABLED' : 'EMPTY';
    }
    if (supported.has('booking')) {
      calendars = demo.calendars ?? [];
      whatsappMode = demo.whatsappMode ?? 'GENERAL';
      bookingStatus = calendars.length > 0 ? 'ENABLED' : 'EMPTY';
    }
    if (supported.has('offers')) {
      offers =
        demo.offers ??
        (catalogItems.length > 0
          ? createDemoPublicOffers({
              items: catalogItems,
              timezone: demo.timezone ?? 'America/Santiago',
              happyHourTargetScope: 'ITEMS',
            })
          : []);
      offersStatus = 'ENABLED';
    }
  } else {
    const loaderOptions = { siteStatus, allowHttpUrls: context.allowHttpUrls };
    const [
      loadedSections,
      loadedSettings,
      catalogMod,
      blogMod,
      galleryMod,
      offersMod,
      calendarMod,
    ] = await Promise.all([
      supported.has('sections') ? fetchSiteSections(context.client, loaderOptions) : Promise.resolve({}),
      options.hasPreloadedSettings
        ? Promise.resolve(remoteSettings)
        : fetchSiteSettings(context.client, loaderOptions),
      supported.has('catalog')
        ? fetchCatalogModule(context.client, { ...loaderOptions, limit: 48 })
        : Promise.resolve({ status: 'DISABLED' as ModuleAvailability, items: [] as CatalogItemView[] }),
      supported.has('blog')
        ? fetchBlogModule(context.client, { ...loaderOptions, limit: 24 })
        : Promise.resolve({ status: 'DISABLED' as ModuleAvailability, items: [] as BlogArticleSummary[] }),
      supported.has('gallery')
        ? fetchGalleriesModule(context.client, loaderOptions)
        : Promise.resolve({ status: 'DISABLED' as ModuleAvailability, items: [] as GallerySummary[] }),
      supported.has('offers')
        ? fetchActiveOffersModule(context.client, loaderOptions)
        : Promise.resolve({ status: 'DISABLED' as ModuleAvailability, items: [] as PublicActiveOffer[] }),
      supported.has('booking')
        ? fetchPublicWebCalendarsModule(context.client, loaderOptions)
        : Promise.resolve({
            status: 'DISABLED' as ModuleAvailability,
            items: [] as PublicWebCalendarSummary[],
            whatsappMode: 'GENERAL' as CalendarWhatsappMode,
          }),
    ]);

    sections = loadedSections;
    sectionsStatus = supported.has('sections')
      ? Object.keys(sections).length > 0
        ? 'ENABLED'
        : 'EMPTY'
      : 'DISABLED';
    remoteSettings = loadedSettings;
    catalogItems = catalogMod.items;
    catalogStatus = catalogMod.status;
    articles = blogMod.items;
    blogStatus = blogMod.status;
    galleries = galleryMod.items;
    galleryStatus = galleryMod.status;
    offers = offersMod.items;
    offersStatus = offersMod.status;
    calendars = calendarMod.items;
    bookingStatus = calendarMod.status;
    whatsappMode = calendarMod.whatsappMode;
  }

  const { design, globalSeo } = resolveDesignAndSeo(context, siteStatus, remoteSettings, options);

  const showBookingSetting =
    typeof design.resolvedSettings.show_booking === 'boolean'
      ? design.resolvedSettings.show_booking
      : true;

  const primaryCalendar = calendars[0] ?? null;
  const bookingEnabled =
    supported.has('booking') &&
    showBookingSetting &&
    bookingStatus !== 'DISABLED' &&
    calendars.length > 0 &&
    Boolean(isDemoMode || bookingStatus === 'ENABLED');

  const heroTitle =
    typeof sections.hero?.title === 'string' && sections.hero.title.trim()
      ? sections.hero.title.trim()
      : globalSeo.siteName || options.defaultSiteName || 'Sitio Web';

  const partialCapabilities: Omit<TenantCapabilities, 'navItems'> = {
    context,
    siteStatus,
    isDemoMode,
    siteName: heroTitle,
    globalSeo,
    design,
    modules: {
      sections: { status: sectionsStatus, data: sections },
      catalog: { status: catalogStatus, items: catalogItems },
      offers: { status: offersStatus, items: offers },
      blog: { status: blogStatus, items: articles },
      gallery: { status: galleryStatus, items: galleries },
      booking: {
        status: bookingEnabled ? 'ENABLED' : bookingStatus,
        enabled: bookingEnabled,
        whatsappMode,
        calendars,
        timezone: primaryCalendar?.timezone ?? options.demoData?.timezone ?? 'America/Santiago',
        slotDurationMinutes:
          primaryCalendar?.slot_interval_minutes ?? options.demoData?.slotDurationMinutes ?? 30,
      },
    },
  };

  const navItems = options.buildNavItems
    ? options.buildNavItems(partialCapabilities)
    : buildDefaultNavItems(partialCapabilities, baseUrl, isHome);

  return {
    ...partialCapabilities,
    navItems,
  };
}
