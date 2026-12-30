import { describe, expect, it, vi } from 'vitest';
import { IkedaApiError } from '@ikedadev/sdk';
import {
  buildCanonicalThemeVars,
  buildSafeCssVarsRule,
  resolveTenantCapabilities,
  SITE_MANIFEST_SCHEMA_VERSION,
  validateSiteManifest,
  withBase,
  type SiteManifest,
  type SiteStatus,
  type TenantRuntimeContext,
} from '../src/index.js';
import {
  createRuntimeTenantClient,
  readCloudflareRuntimeEnv,
} from '../src/cloudflare.js';

const ACTIVE_STATUS: SiteStatus = {
  status: 'ACTIVE',
  suspended: false,
  reason: null,
  isDemoMode: false,
};

const DEMO_STATUS: SiteStatus = {
  status: 'ACTIVE',
  suspended: false,
  reason: null,
  isDemoMode: true,
};

const SUSPENDED_STATUS: SiteStatus = {
  status: 'SUSPENDED',
  suspended: true,
  reason: 'MAINTENANCE',
  isDemoMode: false,
};

const SEO_DEFAULTS = {
  siteName: 'Kropy Demo',
  defaultTitle: 'Kropy Demo — Inicio',
  defaultDescription: 'Descripción demo',
};

describe('withBase', () => {
  it('prefixes root-relative paths cleanly without double slashes', () => {
    expect(withBase('/blog/', '/templates/base/')).toBe('/templates/base/blog/');
    expect(withBase('galeria', '/templates/base')).toBe('/templates/base/galeria');
    expect(withBase('/blog/', '/')).toBe('/blog/');
    expect(withBase('/', '/templates/base/')).toBe('/templates/base/');
  });

  it('avoids double-prefixing paths already starting with baseUrl', () => {
    expect(withBase('/templates/base/blog/', '/templates/base/')).toBe('/templates/base/blog/');
  });

  it('leaves external URLs, mailto, tel, and pure hash anchors untouched', () => {
    expect(withBase('https://example.com', '/templates/base/')).toBe('https://example.com');
    expect(withBase('mailto:hi@kropy.cl', '/templates/base/')).toBe('mailto:hi@kropy.cl');
    expect(withBase('tel:+56912345678', '/templates/base/')).toBe('tel:+56912345678');
    expect(withBase('#contacto', '/templates/base/')).toBe('#contacto');
  });
});

describe('canonical theme tokens & derived states', () => {
  it('auto-derives -hover and -soft when canonical primary/accent hex is passed to buildSafeCssVarsRule', () => {
    const css = buildSafeCssVarsRule({
      '--kropy-color-primary': '#0f766e',
      '--kropy-color-accent': '#c95222',
    });

    expect(css).toContain('--kropy-color-primary: #0f766e;');
    expect(css).toContain('--kropy-color-primary-hover: color-mix(in srgb, #0f766e 85%, #000000);');
    expect(css).toContain('--kropy-color-primary-soft: color-mix(in srgb, #0f766e 14%, transparent);');
    expect(css).toContain('--kropy-color-accent: #c95222;');
    expect(css).toContain('--kropy-color-accent-hover: color-mix(in srgb, #c95222 85%, #000000);');
    expect(css).toContain('--kropy-color-accent-soft: color-mix(in srgb, #c95222 14%, transparent);');
  });

  it('preserves caller-provided -hover overrides and builds canonical vars safely', () => {
    const vars = buildCanonicalThemeVars({
      primaryColor: '#1d4ed8',
      accentColor: 'invalid-color',
      backgroundColor: '#fafafa',
      extraVars: { '--kropy-color-primary-hover': '#1e40af' },
    });

    expect(vars['--kropy-color-primary']).toBe('#1d4ed8');
    expect(vars['--kropy-color-primary-hover']).toBe('#1e40af');
    expect(vars['--kropy-color-primary-soft']).toBe('color-mix(in srgb, #1d4ed8 14%, transparent)');
    expect(vars['--kropy-color-accent']).toBeUndefined();
    expect(vars['--kropy-color-bg']).toBe('#fafafa');
  });
});

describe('validateSiteManifest', () => {
  const validStaticManifest: SiteManifest = {
    schema_version: SITE_MANIFEST_SCHEMA_VERSION,
    id: 'base',
    tier: 'template',
    package_name: '@kropy/site-base',
    worker_name_default: 'kropy-site-base',
    runtime: {
      mode: 'static-only',
      adapter: 'none',
      compatibility_flags: [],
      build_env: ['IKEDA_API_URL', 'IKEDA_API_KEY'],
      runtime_secrets: [],
      ssr_endpoints: [],
    },
    modules: {
      supported: ['sections', 'catalog', 'offers', 'blog', 'gallery'],
      inject_routes: { blog: true, gallery: true, notFound: true },
    },
    slots: { 'before-contact': ['gallery-preview', 'blog-preview'] },
    themes: {
      default: 'default',
      available: ['default', 'editorial', 'minimal'],
      supports_color_mode_toggle: false,
    },
  };

  it('accepts a valid static-only manifest', () => {
    expect(validateSiteManifest(validStaticManifest)).toEqual([]);
  });

  it('rejects runtime_secrets or ssr_endpoints on static-only sites', () => {
    const bad: SiteManifest = {
      ...validStaticManifest,
      runtime: {
        ...validStaticManifest.runtime,
        adapter: 'cloudflare',
        runtime_secrets: ['IKEDA_API_KEY'],
        ssr_endpoints: ['/api/offers/quote'],
      },
    };
    const errors = validateSiteManifest(bad);
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('resolveTenantCapabilities', () => {
  it('short-circuits cleanly when siteStatus.suspended is true', async () => {
    const ctx: TenantRuntimeContext = {
      client: null,
      theme: 'default',
      isProd: true,
    };

    const cap = await resolveTenantCapabilities(ctx, {
      siteStatus: SUSPENDED_STATUS,
      seoDefaults: SEO_DEFAULTS,
      defaultSiteName: 'Negocio Demo',
    });

    expect(cap.siteStatus.suspended).toBe(true);
    expect(cap.navItems).toEqual([]);
    expect(cap.design.customCss).toBeNull();
    expect(cap.modules.blog.status).toBe('SUSPENDED');
    expect(cap.modules.booking.enabled).toBe(false);
  });

  it('resolves demo data and derives conditional navItems with baseUrl', async () => {
    const ctx: TenantRuntimeContext = {
      client: null,
      theme: 'default',
      isProd: false,
    };

    const cap = await resolveTenantCapabilities(ctx, {
      siteStatus: DEMO_STATUS,
      seoDefaults: SEO_DEFAULTS,
      baseUrl: '/templates/base/',
      isHome: false,
      supportedModules: ['sections', 'blog', 'gallery', 'booking'],
      demoData: {
        sections: {
          hero: {
            id: 's1',
            section_key: 'hero',
            title: 'Estudio Sur',
            description: null,
            display_order: 1,
            content: {},
            published_at: null,
          },
          contact: {
            id: 's2',
            section_key: 'contact',
            title: 'Contacto',
            description: null,
            display_order: 2,
            content: {},
            published_at: null,
          },
        },
        articles: [
          {
            id: 'a1',
            slug: 'hola',
            title: 'Hola',
            excerpt: null,
            cover_image_url: null,
            published_at: null,
            author_name: null,
            reading_time_minutes: 2,
            tags: [],
          },
        ],
        galleries: [],
        calendars: [
          {
            id: 'c1',
            name: 'General',
            public_label: 'General',
            label: 'General',
            timezone: 'America/Santiago',
            slot_interval_minutes: 30,
            contact_phone: null,
            display_order: 1,
          },
        ],
      },
    });

    expect(cap.isDemoMode).toBe(true);
    expect(cap.siteName).toBe('Estudio Sur');
    expect(cap.modules.blog.status).toBe('ENABLED');
    expect(cap.modules.gallery.status).toBe('EMPTY');
    expect(cap.modules.booking.enabled).toBe(true);
    expect(cap.navItems.map((i) => i.href)).toEqual([
      '/templates/base/',
      '/templates/base/blog/',
      '/templates/base/agendar/',
      '/templates/base/#contacto',
    ]);
  });

  it('handles 403 MODULE_DISABLED gracefully without suspending the site', async () => {
    const err403 = new IkedaApiError({
      message: 'Module disabled',
      status: 403,
      code: 'MODULE_DISABLED',
    });

    const ctx: TenantRuntimeContext = {
      client: {
        tenantId: 't-1',
        sdk: {
          content: {
            listSections: vi.fn().mockResolvedValue({ notModified: false, data: [] }),
            getSiteSettings: vi.fn().mockResolvedValue({ notModified: false, data: null }),
            listArticles: vi.fn().mockRejectedValue(err403),
            getGalleries: vi.fn().mockRejectedValue(err403),
          },
        } as unknown as NonNullable<TenantRuntimeContext['client']>['sdk'],
      },
      theme: 'default',
      isProd: true,
    };

    const cap = await resolveTenantCapabilities(ctx, {
      siteStatus: ACTIVE_STATUS,
      seoDefaults: SEO_DEFAULTS,
      supportedModules: ['sections', 'blog', 'gallery'],
    });

    expect(cap.siteStatus.suspended).toBe(false);
    expect(cap.modules.blog.status).toBe('DISABLED');
    expect(cap.modules.gallery.status).toBe('DISABLED');
  });
});

describe('@kropy/astro-kit/cloudflare runtime env helpers', () => {
  it('reads env from locals.runtime.env and devEnv fallback cleanly', async () => {
    const fromLocals = await readCloudflareRuntimeEnv(
      { runtime: { env: { IKEDA_API_URL: 'https://api.kropy.cl' } } },
      'IKEDA_API_URL',
    );
    expect(fromLocals).toBe('https://api.kropy.cl');

    const fromDev = await readCloudflareRuntimeEnv({}, 'CUSTOM_TEST_KEY_123', {
      devEnv: { CUSTOM_TEST_KEY_123: 'dev-val' },
    });
    expect(fromDev).toBe('dev-val');

    // Simulates `@astrojs/cloudflare@15` (Astro 6/7) where accessing `locals.runtime.env` throws
    const astro7Locals = {
      runtime: {
        get env() {
          throw new Error(
            'Astro.locals.runtime.env has been removed in Astro v6. Use \'import { env } from "cloudflare:workers"\' instead.',
          );
        },
      },
    };
    const fromThrowingLocals = await readCloudflareRuntimeEnv(
      astro7Locals,
      'CUSTOM_TEST_KEY_456',
      { devEnv: { CUSTOM_TEST_KEY_456: 'fallback-ok' } },
    );
    expect(fromThrowingLocals).toBe('fallback-ok');
  });

  it('creates an IkedaClient when runtime credentials exist and returns null otherwise', async () => {
    const missing = await createRuntimeTenantClient({});
    expect(missing).toBeNull();

    const client = await createRuntimeTenantClient({
      runtime: {
        env: {
          IKEDA_API_URL: 'https://api.kropy.cl',
          IKEDA_API_KEY: 'test-secret-key',
        },
      },
    });
    expect(client).not.toBeNull();
  });
});
