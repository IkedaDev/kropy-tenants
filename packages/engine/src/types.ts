import type { SiteManifest } from '@kropy/astro-kit';

export const KROPY_OVERRIDE_KEYS = [
  'BlogIndex',
  'BlogPost',
  'GalleryIndex',
  'GalleryDetail',
  'BookingPage',
  'NotFound',
] as const;

export type KropyOverrideKey = (typeof KROPY_OVERRIDE_KEYS)[number];

export type KropyOverridesMap = Partial<Record<KropyOverrideKey, string>>;

export interface KropyIntegrationOptions {
  /** Static site manifest (never pass env var values or secrets here). */
  manifest: SiteManifest;
  /** Relative path from project root to the site's layout component (e.g. `./src/layouts/SiteLayout.astro`). */
  layout: string;
  /** Relative path from project root to the site's loader module exporting `loadCapabilities`, `loadArticleBySlug`, `loadGalleryBySlug`. */
  siteLoader: string;
  /** Relative path from project root to conventional UI overrides directory. Defaults to `./src/overrides`. */
  overridesDir?: string;
  /** Automatically attach `@astrojs/sitemap` when `SITE_URL` is configured. Defaults to `true`. */
  enableSitemap?: boolean;
  /** Env var flag that forces static-only demo builds (disabling SSR endpoints). Defaults to `KROPY_STATIC_DEMO`. */
  staticDemoEnvVar?: string;
}

export interface SsrEndpointGateInput {
  manifest: SiteManifest;
  hasAdapter: boolean;
  isStaticDemo: boolean;
}
