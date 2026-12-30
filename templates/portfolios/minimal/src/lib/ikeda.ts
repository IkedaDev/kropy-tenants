import {
  extractPortfolioContent,
  type PortfolioContent,
  type SiteNavigationItem,
  type TenantCapabilities,
} from '@kropy/astro-kit';
import { createSiteLoader } from '@kropy/engine/site-loader';
import { MINIMAL_SEO_DEFAULTS, blueprint, manifest } from '../blueprint';
import {
  DEMO_PORTFOLIO_ARTICLES,
  DEMO_PORTFOLIO_ARTICLE_SUMMARIES,
  DEMO_PORTFOLIO_GALLERIES,
  DEMO_PORTFOLIO_SECTIONS,
} from './demo-data';

export type PortfolioNavItem = SiteNavigationItem;

export function derivePortfolioView(capabilities: TenantCapabilities): {
  portfolio: PortfolioContent;
} {
  const portfolio = extractPortfolioContent(capabilities.modules.sections.data, {
    allowHttpUrls: capabilities.context.allowHttpUrls,
  });
  return { portfolio };
}

const siteLoader = createSiteLoader({
  manifest,
  blueprintSettings: blueprint.settings,
  seoDefaults: MINIMAL_SEO_DEFAULTS,
  defaultSiteName: 'Portafolio',
  darkThemes: ['minimal-dark'],
  demoData: {
    sections: DEMO_PORTFOLIO_SECTIONS,
    articles: DEMO_PORTFOLIO_ARTICLE_SUMMARIES,
    galleries: DEMO_PORTFOLIO_GALLERIES,
  },
  demoDetails: {
    getArticleBySlug: (slug) => DEMO_PORTFOLIO_ARTICLES.find((a) => a.slug === slug) ?? null,
    getGalleryBySlug: (slug) => DEMO_PORTFOLIO_GALLERIES.find((g) => g.slug === slug) ?? null,
  },
  extraCssVars: ({ accentColor }) =>
    accentColor
      ? {
          '--accent': accentColor,
          '--accent-hover': `color-mix(in srgb, ${accentColor} 82%, var(--ink))`,
          '--accent-soft': `color-mix(in srgb, ${accentColor} 11%, transparent)`,
        }
      : {},
  buildNavItems: (cap) => {
    if (cap.siteStatus.suspended) return [];
    const portfolio = extractPortfolioContent(cap.modules.sections.data, {
      allowHttpUrls: cap.context.allowHttpUrls,
    });
    const home = siteLoader.withBase('/');
    const items: SiteNavigationItem[] = [];
    if (portfolio.about) items.push({ label: 'Sobre mí', href: `${home}#sobre-mi`, module: 'sections' });
    if (portfolio.projects) items.push({ label: 'Proyectos', href: `${home}#proyectos`, module: 'sections' });
    if (portfolio.experience) items.push({ label: 'Experiencia', href: `${home}#experiencia`, module: 'sections' });
    if (portfolio.skills) items.push({ label: 'Habilidades', href: `${home}#habilidades`, module: 'sections' });
    if (cap.modules.gallery.status === 'ENABLED' && cap.modules.gallery.items.length > 0) {
      items.push({ label: 'Galería', href: siteLoader.withBase('/galeria'), module: 'gallery' });
    }
    if (cap.modules.blog.status === 'ENABLED' && cap.modules.blog.items.length > 0) {
      items.push({ label: 'Blog', href: siteLoader.withBase('/blog'), module: 'blog' });
    }
    if (portfolio.contact) items.push({ label: 'Contacto', href: `${home}#contacto`, module: 'sections' });
    return items;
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
