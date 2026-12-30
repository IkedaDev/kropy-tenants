import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { SITE_MANIFEST_SCHEMA_VERSION, type SiteManifest } from '@kropy/astro-kit';
import {
  buildVirtualSiteConfigModule,
  createSiteLoader,
  discoverOverrides,
  kropyIntegration,
  resolveAstroSiteAndBase,
  shouldInjectSsrEndpoints,
} from '../src/index.js';

const STATIC_MANIFEST: SiteManifest = {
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

const HYBRID_MANIFEST: SiteManifest = {
  schema_version: SITE_MANIFEST_SCHEMA_VERSION,
  id: 'services-meadow',
  tier: 'template',
  package_name: '@kropy/tpl-services-meadow',
  worker_name_default: 'kropy-tpl-services-meadow',
  runtime: {
    mode: 'hybrid-worker',
    adapter: 'cloudflare',
    compatibility_flags: ['nodejs_compat'],
    build_env: ['IKEDA_API_URL', 'IKEDA_API_KEY'],
    runtime_secrets: ['IKEDA_API_URL', 'IKEDA_API_KEY'],
    ssr_endpoints: ['/api/booking/availability', '/api/offers/quote'],
  },
  modules: {
    supported: ['sections', 'catalog', 'offers', 'blog', 'gallery', 'booking'],
    inject_routes: { blog: true, gallery: true, booking: true, notFound: true },
  },
  slots: {},
  themes: {
    default: 'meadow-light',
    available: ['meadow-light', 'meadow-dark'],
    supports_color_mode_toggle: true,
  },
};

describe('shouldInjectSsrEndpoints (triple gate)', () => {
  it('returns true ONLY when hybrid-worker + adapter + not static demo', () => {
    expect(
      shouldInjectSsrEndpoints({ manifest: HYBRID_MANIFEST, hasAdapter: true, isStaticDemo: false }),
    ).toBe(true);
    expect(
      shouldInjectSsrEndpoints({ manifest: HYBRID_MANIFEST, hasAdapter: true, isStaticDemo: true }),
    ).toBe(false);
    expect(
      shouldInjectSsrEndpoints({
        manifest: HYBRID_MANIFEST,
        hasAdapter: false,
        isStaticDemo: false,
      }),
    ).toBe(false);
    expect(
      shouldInjectSsrEndpoints({ manifest: STATIC_MANIFEST, hasAdapter: true, isStaticDemo: false }),
    ).toBe(false);
  });
});

describe('resolveAstroSiteAndBase', () => {
  it('resolves valid SITE_URL and SITE_BASE with safe fallbacks', () => {
    expect(
      resolveAstroSiteAndBase({
        SITE_URL: 'https://kropy-templates.ikedadev.com',
        SITE_BASE: '/templates/base/',
      }),
    ).toEqual({
      site: 'https://kropy-templates.ikedadev.com',
      base: '/templates/base/',
    });

    expect(resolveAstroSiteAndBase({ SITE_URL: 'javascript:alert(1)', SITE_BASE: 'relative' })).toEqual({
      base: '/',
    });
  });
});

describe('discoverOverrides & buildVirtualSiteConfigModule', () => {
  it('discovers conventional override files and never serializes env secrets', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kropy-engine-test-'));
    try {
      const overridesDir = path.join(tmpDir, 'src', 'overrides');
      fs.mkdirSync(overridesDir, { recursive: true });
      fs.writeFileSync(path.join(overridesDir, 'BlogIndex.astro'), '<div>Blog</div>');
      fs.writeFileSync(path.join(overridesDir, 'Ignored.astro'), '<div>Ignored</div>');

      const overrides = discoverOverrides(tmpDir);
      expect(Object.keys(overrides)).toEqual(['BlogIndex']);
      expect(overrides.BlogIndex).toMatch(/BlogIndex\.astro$/);

      const code = buildVirtualSiteConfigModule({
        manifest: STATIC_MANIFEST,
        layoutPath: '/app/src/layouts/SiteLayout.astro',
        siteLoaderPath: '/app/src/lib/site.ts',
        overrides,
      });

      expect(code).toContain('import SiteLayout from "/app/src/layouts/SiteLayout.astro";');
      expect(code).toContain('import Override_BlogIndex from');
      expect(code).not.toContain('process.env');
      expect(code).not.toContain('X-Api-Key');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('kropyIntegration hook behavior', () => {
  function runSetup(manifest: SiteManifest, opts: { hasAdapter: boolean; staticDemo?: boolean }) {
    const prev = process.env.KROPY_STATIC_DEMO;
    if (opts.staticDemo) process.env.KROPY_STATIC_DEMO = '1';
    else delete process.env.KROPY_STATIC_DEMO;

    try {
      const integration = kropyIntegration({
        manifest,
        layout: './src/layouts/SiteLayout.astro',
        siteLoader: './src/lib/site.ts',
      });

      const injected: Array<{ pattern: string; entrypoint: string; prerender?: boolean }> = [];
      const updateConfig = vi.fn();
      const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };

      const setup = integration.hooks['astro:config:setup']!;
      setup({
        config: {
          root: pathToFileURL(process.cwd()),
          base: '/',
          site: undefined,
          integrations: [],
          adapter: opts.hasAdapter ? { name: '@astrojs/cloudflare', hooks: {} } : undefined,
        } as never,
        updateConfig,
        injectRoute: (route: { pattern: string; entrypoint: string; prerender?: boolean }) => {
          injected.push(route);
        },
        logger: logger as never,
      } as never);

      return { injected, updateConfig, logger };
    } finally {
      if (prev === undefined) delete process.env.KROPY_STATIC_DEMO;
      else process.env.KROPY_STATIC_DEMO = prev;
    }
  }

  it('injects static routes only for static-only sites', () => {
    const { injected } = runSetup(STATIC_MANIFEST, { hasAdapter: false });
    expect(injected.map((r) => r.pattern)).toEqual(['/blog/[...slug]', '/galeria/[...slug]', '/404']);
    expect(injected.every((r) => r.prerender === true)).toBe(true);
  });

  it('injects SSR endpoints for hybrid-worker with adapter when NOT static demo', () => {
    const { injected } = runSetup(HYBRID_MANIFEST, { hasAdapter: true, staticDemo: false });
    expect(injected.map((r) => r.pattern)).toEqual([
      '/blog/[...slug]',
      '/galeria/[...slug]',
      '/agendar/[...slug]',
      '/404',
      '/api/booking/availability',
      '/api/offers/quote',
    ]);
    const ssrRoutes = injected.filter((r) => r.pattern.startsWith('/api/'));
    expect(ssrRoutes.every((r) => r.prerender === false)).toBe(true);
  });

  it('skips SSR endpoints during KROPY_STATIC_DEMO=1 even on hybrid-worker with adapter', () => {
    const { injected } = runSetup(HYBRID_MANIFEST, { hasAdapter: true, staticDemo: true });
    expect(injected.some((r) => r.pattern.startsWith('/api/'))).toBe(false);
    expect(injected.map((r) => r.pattern)).toEqual([
      '/blog/[...slug]',
      '/galeria/[...slug]',
      '/agendar/[...slug]',
      '/404',
    ]);
  });
});

describe('createSiteLoader', () => {
  it('loads demo capabilities cleanly without credentials and prefixes routes with baseUrl', async () => {
    const loader = createSiteLoader({
      manifest: STATIC_MANIFEST,
      seoDefaults: {
        siteName: 'Demo',
        defaultTitle: 'Demo',
        defaultDescription: 'Desc',
      },
      readEnv: () => undefined,
      baseUrl: '/templates/base/',
      isProd: false,
      demoData: {
        articles: [
          {
            id: 'a1',
            slug: 'hello',
            title: 'Hello',
            excerpt: null,
            cover_image_url: null,
            published_at: null,
            author_name: null,
            reading_time_minutes: 3,
            tags: [],
          },
        ],
      },
    });

    expect(loader.withBase('/blog/')).toBe('/templates/base/blog/');
    const cap = await loader.loadCapabilities({ isHome: false });
    expect(cap.isDemoMode).toBe(true);
    expect(cap.siteStatus.suspended).toBe(false);
    expect(cap.modules.blog.status).toBe('ENABLED');
    expect(cap.navItems.some((item) => item.href === '/templates/base/blog/')).toBe(true);
  });
});
