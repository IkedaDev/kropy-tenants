import { describe, expect, it } from 'vitest';
import {
  SEO_SETTINGS_GROUP,
  SEO_SETTING_KEYS,
  createSeoSettingsSchema,
  createSeoSettingsValues,
  extractGlobalSeoSettings,
  resolveSiteSeo,
  resolveSiteSettings,
  type GlobalSeoDefaults,
  type SiteSettings,
  type SiteSettingsBlueprint,
  type SiteStatus,
} from '../src/index.js';

const ACTIVE_STATUS: SiteStatus = {
  status: 'ACTIVE',
  suspended: false,
  reason: null,
  isDemoMode: false,
};

const SUSPENDED_UNAVAILABLE: SiteStatus = {
  status: 'SUSPENDED',
  suspended: true,
  reason: 'UNAVAILABLE',
  rawReason: 'BILLING',
  isDemoMode: false,
};

const SUSPENDED_MAINTENANCE: SiteStatus = {
  status: 'SUSPENDED',
  suspended: true,
  reason: 'MAINTENANCE',
  rawReason: 'MAINTENANCE',
  isDemoMode: false,
};

const DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Lumbre Estudio',
  defaultTitle: 'Lumbre Estudio — Cursos y Fotografía Editorial',
  defaultDescription:
    'Aprende fotografía editorial, iluminación dirigida y revelado profesional con cursos en línea.',
};

const BLUEPRINT_SETTINGS: SiteSettingsBlueprint = {
  template_id: 'portfolio/darkroom',
  schema_version: 1,
  schema: [...createSeoSettingsSchema(DEFAULTS)],
  values: {
    ...createSeoSettingsValues(DEFAULTS),
  },
};

describe('createSeoSettingsSchema & createSeoSettingsValues', () => {
  it('declares all 5 standard SEO keys in group "SEO" with expected metadata', () => {
    const schema = createSeoSettingsSchema(DEFAULTS);
    expect(schema.map((f) => f.key)).toEqual([
      SEO_SETTING_KEYS.siteName,
      SEO_SETTING_KEYS.defaultTitle,
      SEO_SETTING_KEYS.defaultDescription,
      SEO_SETTING_KEYS.ogImageUrl,
      SEO_SETTING_KEYS.robotsNoindex,
    ]);

    for (const field of schema) {
      expect(field.group).toBe(SEO_SETTINGS_GROUP);
      expect(field.help_text).toBeTruthy();
    }

    const siteName = schema.find((f) => f.key === SEO_SETTING_KEYS.siteName);
    const title = schema.find((f) => f.key === SEO_SETTING_KEYS.defaultTitle);
    const desc = schema.find((f) => f.key === SEO_SETTING_KEYS.defaultDescription);
    const og = schema.find((f) => f.key === SEO_SETTING_KEYS.ogImageUrl);
    const robots = schema.find((f) => f.key === SEO_SETTING_KEYS.robotsNoindex);

    expect(siteName?.type).toBe('text');
    expect(siteName?.max_length).toBe(80);
    expect(title?.type).toBe('text');
    expect(title?.max_length).toBe(65);
    expect(desc?.type).toBe('textarea');
    expect(desc?.max_length).toBe(160);
    expect(og?.type).toBe('image');
    expect(og?.media_context).toBe('branding');
    expect(og?.default).toBeNull();
    expect(robots?.type).toBe('boolean');
    expect(robots?.default).toBe(false);
  });

  it('sets seo_og_image_url to null (never empty string) in initial values', () => {
    const values = createSeoSettingsValues(DEFAULTS);
    expect(values[SEO_SETTING_KEYS.ogImageUrl]).toBeNull();
    expect(values[SEO_SETTING_KEYS.robotsNoindex]).toBe(false);
    expect(values[SEO_SETTING_KEYS.siteName]).toBe(DEFAULTS.siteName);
  });
});

describe('extractGlobalSeoSettings & resolveSiteSeo', () => {
  it('falls back cleanly to blueprint defaults when remote settings are null or values are empty', () => {
    const resolvedFromNull = resolveSiteSettings(BLUEPRINT_SETTINGS, null);
    const globalFromNull = extractGlobalSeoSettings(resolvedFromNull, DEFAULTS);

    expect(globalFromNull).toEqual({
      siteName: DEFAULTS.siteName,
      defaultTitle: DEFAULTS.defaultTitle,
      defaultDescription: DEFAULTS.defaultDescription,
      ogImageUrl: null,
      robotsNoindex: false,
    });

    const emptyRemote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/darkroom',
      schema_version: 1,
      settings_schema: BLUEPRINT_SETTINGS.schema,
      values: {},
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const resolvedFromEmpty = resolveSiteSettings(BLUEPRINT_SETTINGS, emptyRemote);
    const globalFromEmpty = extractGlobalSeoSettings(resolvedFromEmpty, DEFAULTS);
    expect(globalFromEmpty).toEqual(globalFromNull);
  });

  it('enforces strict precedence: route/entity > global site_settings > blueprint defaults', () => {
    const remote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/darkroom',
      schema_version: 1,
      settings_schema: BLUEPRINT_SETTINGS.schema,
      values: {
        seo_site_name: 'Estudio Norte',
        seo_default_title: 'Estudio Norte | Fotografía Comercial',
        seo_default_description: 'Descripción global personalizada por el tenant.',
        seo_og_image_url: 'https://cdn.kropy.cl/tenants/t1/og-global.jpg',
        seo_robots_noindex: false,
      },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const resolved = resolveSiteSettings(BLUEPRINT_SETTINGS, remote);
    const globalSeo = extractGlobalSeoSettings(resolved, DEFAULTS);

    // Home route uses global SEO verbatim without duplicating "| siteName"
    const homeSeo = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo,
      siteUrl: 'https://estudionorte.cl',
      fallbackOgImage: '/images/hero-editorial.webp',
    });

    expect(homeSeo.title).toBe('Estudio Norte | Fotografía Comercial');
    expect(homeSeo.siteName).toBe('Estudio Norte');
    expect(homeSeo.description).toBe('Descripción global personalizada por el tenant.');
    expect(homeSeo.ogImage).toBe('https://cdn.kropy.cl/tenants/t1/og-global.jpg');
    expect(homeSeo.canonicalUrl).toBe('https://estudionorte.cl/');
    expect(homeSeo.robots).toBe('index, follow');

    // Article route overrides title, description, ogImage and canonicalUrl
    const articleSeo = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo,
      siteUrl: 'https://estudionorte.cl',
      route: {
        title: 'Guía de luz natural',
        description: 'Meta descripción del artículo.',
        ogImage: 'https://cdn.kropy.cl/tenants/t1/article-cover.jpg',
        ogType: 'article',
        canonicalPath: '/blog/guia-luz-natural/',
        noindex: false,
      },
    });

    expect(articleSeo.title).toBe('Guía de luz natural | Estudio Norte');
    expect(articleSeo.siteName).toBe('Estudio Norte');
    expect(articleSeo.description).toBe('Meta descripción del artículo.');
    expect(articleSeo.ogImage).toBe('https://cdn.kropy.cl/tenants/t1/article-cover.jpg');
    expect(articleSeo.ogType).toBe('article');
    expect(articleSeo.canonicalUrl).toBe('https://estudionorte.cl/blog/guia-luz-natural/');
    expect(articleSeo.robots).toBe('index, follow');

    // Article with empty description & ogImage falls back to global SEO
    const articlePartialSeo = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo,
      siteUrl: 'https://estudionorte.cl',
      route: {
        title: 'Artículo sin meta extra',
        description: '',
        ogImage: null,
        ogType: 'article',
        canonicalPath: '/blog/sin-meta/',
      },
    });

    expect(articlePartialSeo.description).toBe('Descripción global personalizada por el tenant.');
    expect(articlePartialSeo.ogImage).toBe('https://cdn.kropy.cl/tenants/t1/og-global.jpg');
  });

  it('applies global seo_robots_noindex=true across all routes even when route.noindex is false', () => {
    const globalSeo = extractGlobalSeoSettings(
      {
        seo_site_name: 'Sitio en Staging',
        seo_default_title: 'Sitio en Staging',
        seo_default_description: 'Descripción',
        seo_og_image_url: null,
        seo_robots_noindex: true,
      },
      DEFAULTS,
    );

    const articleSeo = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo,
      route: {
        title: 'Mi artículo',
        noindex: false,
      },
    });

    expect(articleSeo.robots).toBe('noindex, nofollow');
  });

  it('forces noindex, nofollow and omits business metadata when siteStatus.suspended is true', () => {
    const globalSeo = extractGlobalSeoSettings(
      {
        seo_site_name: 'Negocio Secreto',
        seo_default_title: 'Negocio Secreto — Ofertas',
        seo_default_description: 'Descripción confidencial',
        seo_og_image_url: 'https://cdn.kropy.cl/og.jpg',
        seo_robots_noindex: false,
      },
      DEFAULTS,
    );

    const unavailable = resolveSiteSeo({
      siteStatus: SUSPENDED_UNAVAILABLE,
      globalSeo,
      siteUrl: 'https://negocio.cl',
      route: {
        title: 'Artículo público',
        description: 'No debe aparecer',
        ogImage: 'https://cdn.kropy.cl/art.jpg',
        noindex: false,
      },
    });

    expect(unavailable.title).toBe('Sitio web fuera de servicio');
    expect(unavailable.siteName).toBeNull();
    expect(unavailable.description).toBe('');
    expect(unavailable.ogImage).toBeNull();
    expect(unavailable.canonicalUrl).toBeNull();
    expect(unavailable.robots).toBe('noindex, nofollow');

    const maintenance = resolveSiteSeo({
      siteStatus: SUSPENDED_MAINTENANCE,
      globalSeo,
    });
    expect(maintenance.title).toBe('Sitio en mantenimiento');
    expect(maintenance.robots).toBe('noindex, nofollow');
  });

  it('rejects malicious seo_og_image_url values and resolves safe relative fallback with siteUrl', () => {
    const maliciousValues = [
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)>',
      '//evil.example.com/tracker.png',
      'http://insecure.example.com/og.jpg',
    ];

    for (const badUrl of maliciousValues) {
      const remote: SiteSettings = {
        tenant_id: 't-1',
        template_id: 'portfolio/darkroom',
        schema_version: 1,
        settings_schema: BLUEPRINT_SETTINGS.schema,
        values: {
          seo_og_image_url: badUrl,
        },
        updated_by: null,
        created_at: null,
        updated_at: null,
      };

      const resolved = resolveSiteSettings(BLUEPRINT_SETTINGS, remote);
      const globalSeo = extractGlobalSeoSettings(resolved, DEFAULTS);
      expect(globalSeo.ogImageUrl).toBeNull();

      const pageSeo = resolveSiteSeo({
        siteStatus: ACTIVE_STATUS,
        globalSeo,
        route: { ogImage: badUrl },
      });
      expect(pageSeo.ogImage).toBeNull();
    }

    // Safe relative fallback image resolves to absolute URL when siteUrl is set
    const demoGlobal = extractGlobalSeoSettings({}, DEFAULTS);
    const withSiteUrl = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo: demoGlobal,
      siteUrl: 'https://demos.kropy.cl',
      fallbackOgImage: '/demos/darkroom/images/hero-editorial.webp',
    });
    expect(withSiteUrl.ogImage).toBe('https://demos.kropy.cl/demos/darkroom/images/hero-editorial.webp');

    // Without siteUrl (local demo), keeps safe root-relative path
    const withoutSiteUrl = resolveSiteSeo({
      siteStatus: ACTIVE_STATUS,
      globalSeo: demoGlobal,
      fallbackOgImage: '/images/hero-editorial.webp',
    });
    expect(withoutSiteUrl.ogImage).toBe('/images/hero-editorial.webp');
  });
});
