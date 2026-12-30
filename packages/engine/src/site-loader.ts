import {
  createTenantClient,
  fetchBlogArticleBySlug,
  fetchGalleryBySlug,
  fetchSiteSettings,
  resolveSiteStatus,
  resolveTenantCapabilities,
  withBase as kitWithBase,
  type BlogArticleDetail,
  type DemoCapabilitiesData,
  type GalleryDetail,
  type GlobalSeoDefaults,
  type SiteManifest,
  type SiteNavigationItem,
  type SiteSettings,
  type SiteSettingsBlueprint,
  type SiteStatus,
  type SiteTheme,
  type TenantCapabilities,
  type TenantRuntimeContext,
} from '@kropy/astro-kit';

export interface SiteLoaderDemoDetailProvider {
  getArticleBySlug?: (slug: string) => BlogArticleDetail | null;
  getGalleryBySlug?: (slug: string) => GalleryDetail | null;
}

export interface CreateSiteLoaderConfig {
  manifest: SiteManifest;
  blueprintSettings?: SiteSettingsBlueprint | null;
  seoDefaults: GlobalSeoDefaults;
  demoData?: DemoCapabilitiesData;
  demoDetails?: SiteLoaderDemoDetailProvider;
  defaultSiteName?: string;
  defaultFaviconPath?: string;
  darkThemes?: readonly string[];
  extraCssVars?: (input: {
    primaryColor: string | null;
    accentColor: string | null;
    backgroundColor: string | null;
    resolvedSettings: Record<string, unknown>;
  }) => Record<string, string | null | undefined>;
  buildNavItems?: (capabilities: Omit<TenantCapabilities, 'navItems'>) => SiteNavigationItem[];
  /** Optional env reader override (primarily for tests). */
  readEnv?: (key: string) => string | undefined;
  /** Optional base URL override (defaults to `import.meta.env.BASE_URL` or `'/'`). */
  baseUrl?: string;
  /** Optional prod flag override (defaults to `Boolean(import.meta.env.PROD)`). */
  isProd?: boolean;
}

export interface SiteLoader {
  withBase: (path: string) => string;
  getTenantContext: () => TenantRuntimeContext;
  loadSiteStatus: () => Promise<{ context: TenantRuntimeContext; siteStatus: SiteStatus }>;
  loadCapabilities: (options?: { isHome?: boolean }) => Promise<TenantCapabilities>;
  loadArticleBySlug: (slug: string) => Promise<BlogArticleDetail | null>;
  loadGalleryBySlug: (slug: string) => Promise<GalleryDetail | null>;
}

function defaultReadEnv(key: string): string | undefined {
  const viteEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const fromVite = typeof viteEnv?.[key] === 'string' ? (viteEnv[key] as string).trim() : '';
  if (fromVite) return fromVite;
  const fromProcess =
    typeof process !== 'undefined' && process.env ? process.env[key]?.trim() : '';
  return fromProcess || undefined;
}

function defaultBaseUrl(): string {
  const viteEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const base = typeof viteEnv?.BASE_URL === 'string' ? viteEnv.BASE_URL : '/';
  return base || '/';
}

function defaultIsProd(): boolean {
  const viteEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  return Boolean(viteEnv?.PROD);
}

/**
 * App-layer factory that centralizes build-time env var reading, per-build `site_settings`
 * memoization, and capability loading for SSG/hybrid sites — keeping `@kropy/astro-kit`
 * 100% stateless and ready for Phase 3 SSR (`apps/edge-engine`).
 */
export function createSiteLoader(config: CreateSiteLoaderConfig): SiteLoader {
  const readEnv = config.readEnv ?? defaultReadEnv;
  const validThemes = new Set(config.manifest.themes.available);

  // Scoped to this loader instance (per-build in SSG), never inside `@kropy/astro-kit`.
  let cachedSettingsKey: string | null = null;
  let cachedSettingsPromise: Promise<SiteSettings | null> | null = null;

  function resolveBaseUrl(): string {
    return config.baseUrl ?? defaultBaseUrl();
  }

  function withBase(path: string): string {
    return kitWithBase(path, resolveBaseUrl());
  }

  function readEnvTheme(): string | undefined {
    const raw = readEnv('SITE_THEME')?.toLowerCase() ?? '';
    return raw && validThemes.has(raw) ? raw : undefined;
  }

  function getTenantContext(): TenantRuntimeContext {
    const apiUrl = readEnv('IKEDA_API_URL') ?? '';
    const apiKey = readEnv('IKEDA_API_KEY') ?? '';
    const tenantId = readEnv('IKEDA_TENANT_ID');
    const rawMode = readEnv('IKEDA_API_MODE') ?? 'monolith';
    const envTheme = readEnvTheme();
    const siteUrl = readEnv('SITE_URL');
    const allowHttpUrls = readEnv('ALLOW_HTTP_URLS') === 'true';

    const theme: SiteTheme = envTheme ?? config.manifest.themes.default;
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
      isProd: config.isProd ?? defaultIsProd(),
      allowHttpUrls,
    };
  }

  function getCachedSiteSettings(
    context: TenantRuntimeContext,
    siteStatus: SiteStatus,
  ): Promise<SiteSettings | null> {
    if (!context.client || siteStatus.suspended) {
      return Promise.resolve(null);
    }

    if (!context.isProd) {
      return fetchSiteSettings(context.client, {
        siteStatus,
        allowHttpUrls: context.allowHttpUrls,
      });
    }

    const apiUrl = readEnv('IKEDA_API_URL') ?? '';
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

  async function loadSiteStatus(): Promise<{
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

  async function loadCapabilities(
    options: { isHome?: boolean } = {},
  ): Promise<TenantCapabilities> {
    const { context, siteStatus } = await loadSiteStatus();
    const remoteSettings = await getCachedSiteSettings(context, siteStatus);
    const envTheme = readEnvTheme();

    return resolveTenantCapabilities(context, {
      siteStatus,
      blueprintSettings: config.blueprintSettings,
      remoteSettings,
      hasPreloadedSettings: true,
      seoDefaults: config.seoDefaults,
      envFallbacks: envTheme ? { theme_preset: envTheme } : {},
      demoData: config.demoData,
      baseUrl: resolveBaseUrl(),
      supportedModules: config.manifest.modules.supported,
      defaultTheme: config.manifest.themes.default,
      validThemes: config.manifest.themes.available,
      darkThemes: config.darkThemes,
      defaultSiteName: config.defaultSiteName,
      defaultFaviconPath: config.defaultFaviconPath,
      isHome: options.isHome,
      extraCssVars: config.extraCssVars,
      buildNavItems: config.buildNavItems,
    });
  }

  async function loadArticleBySlug(slug: string): Promise<BlogArticleDetail | null> {
    const { context, siteStatus } = await loadSiteStatus();
    if (siteStatus.suspended) return null;

    if (!context.client && siteStatus.isDemoMode) {
      return config.demoDetails?.getArticleBySlug?.(slug) ?? null;
    }

    return fetchBlogArticleBySlug(context.client, slug, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  async function loadGalleryBySlug(slug: string): Promise<GalleryDetail | null> {
    const { context, siteStatus } = await loadSiteStatus();
    if (siteStatus.suspended) return null;

    if (!context.client && siteStatus.isDemoMode) {
      return config.demoDetails?.getGalleryBySlug?.(slug) ?? null;
    }

    return fetchGalleryBySlug(context.client, slug, {
      siteStatus,
      allowHttpUrls: context.allowHttpUrls,
    });
  }

  return {
    withBase,
    getTenantContext,
    loadSiteStatus,
    loadCapabilities,
    loadArticleBySlug,
    loadGalleryBySlug,
  };
}
