import { createSiteLoader } from '@kropy/engine/site-loader';
import type { SiteNavigationItem } from '@kropy/astro-kit';
import { BASE_SEO_DEFAULTS, blueprint, manifest } from '../blueprint';
import {
  DEMO_ARTICLES,
  DEMO_ARTICLE_SUMMARIES,
  DEMO_CATALOG,
  DEMO_GALLERIES,
  DEMO_SECTIONS,
} from './demo-data';

export type { SiteNavigationItem };

const siteLoader = createSiteLoader({
  manifest,
  blueprintSettings: blueprint.settings,
  seoDefaults: BASE_SEO_DEFAULTS,
  defaultSiteName: 'Sitio Web',
  demoData: {
    sections: DEMO_SECTIONS,
    catalog: DEMO_CATALOG,
    articles: DEMO_ARTICLE_SUMMARIES,
    galleries: DEMO_GALLERIES,
  },
  demoDetails: {
    getArticleBySlug: (slug) => DEMO_ARTICLES.find((a) => a.slug === slug) ?? null,
    getGalleryBySlug: (slug) => DEMO_GALLERIES.find((g) => g.slug === slug) ?? null,
  },
});

export const {
  withBase,
  getTenantContext,
  loadSiteStatus,
  loadCapabilities,
  loadArticleBySlug,
  loadGalleryBySlug,
} = siteLoader;
