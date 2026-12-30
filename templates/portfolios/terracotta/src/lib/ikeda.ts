import {
  type SiteNavigationItem,
  type TenantCapabilities,
} from '@kropy/astro-kit';
import { createSiteLoader } from '@kropy/engine/site-loader';
import { TERRACOTTA_SEO_DEFAULTS, blueprint, manifest } from '../blueprint';
import {
  extractTerracottaContent,
  type TerracottaContent,
} from './content';
import {
  DEMO_TERRACOTTA_ARTICLES,
  DEMO_TERRACOTTA_ARTICLE_SUMMARIES,
  DEMO_TERRACOTTA_CATALOG_ITEMS,
  DEMO_TERRACOTTA_GALLERIES,
  DEMO_TERRACOTTA_SECTIONS,
} from './demo-data';

export type TerracottaNavItem = SiteNavigationItem;

export interface TerracottaViewModel {
  content: TerracottaContent;
  showDecorativeAccents: boolean;
}

export function deriveTerracottaView(capabilities: TenantCapabilities): TerracottaViewModel {
  const content = extractTerracottaContent(capabilities.modules.sections.data, {
    allowHttpUrls: capabilities.context.allowHttpUrls,
  });
  const showDecorativeAccents =
    typeof capabilities.design.resolvedSettings.show_decorative_accents === 'boolean'
      ? capabilities.design.resolvedSettings.show_decorative_accents
      : true;
  return { content, showDecorativeAccents };
}

const siteLoader = createSiteLoader({
  manifest,
  blueprintSettings: blueprint.settings,
  seoDefaults: TERRACOTTA_SEO_DEFAULTS,
  defaultSiteName: 'Estudio Terracotta',
  darkThemes: ['terracotta-espresso'],
  demoData: {
    sections: DEMO_TERRACOTTA_SECTIONS,
    catalog: DEMO_TERRACOTTA_CATALOG_ITEMS,
    articles: DEMO_TERRACOTTA_ARTICLE_SUMMARIES,
    galleries: DEMO_TERRACOTTA_GALLERIES,
  },
  demoDetails: {
    getArticleBySlug: (slug) => DEMO_TERRACOTTA_ARTICLES.find((a) => a.slug === slug) ?? null,
    getGalleryBySlug: (slug) => DEMO_TERRACOTTA_GALLERIES.find((g) => g.slug === slug) ?? null,
  },
  extraCssVars: ({ accentColor }) =>
    accentColor
      ? {
          '--accent': accentColor,
          '--accent-hover': `color-mix(in srgb, ${accentColor} 84%, var(--ink))`,
          '--accent-text': accentColor,
          '--accent-warm': `color-mix(in srgb, ${accentColor} 82%, #ffffff)`,
          '--accent-on-dark': `color-mix(in srgb, ${accentColor} 68%, #ffffff)`,
          '--accent-contrast': '#fffdf9',
          '--accent-soft': `color-mix(in srgb, ${accentColor} 13%, transparent)`,
          '--cta-bg': accentColor,
        }
      : {},
  buildNavItems: (cap) => {
    if (cap.siteStatus.suspended) return [];
    const content = extractTerracottaContent(cap.modules.sections.data, {
      allowHttpUrls: cap.context.allowHttpUrls,
    });
    const home = siteLoader.withBase('/');
    const items: SiteNavigationItem[] = [{ label: 'Inicio', href: home, module: 'home' }];
    if (content.about) items.push({ label: 'Sobre mí', href: `${home}#sobre-mi`, module: 'sections' });
    if (content.services) items.push({ label: 'Servicios', href: `${home}#servicios`, module: 'sections' });
    if (cap.modules.catalog.status === 'ENABLED' && cap.modules.catalog.items.length > 0) {
      items.push({ label: 'Paquetes', href: `${home}#paquetes`, module: 'catalog' });
    }
    if (cap.modules.gallery.status === 'ENABLED' && cap.modules.gallery.items.length > 0) {
      items.push({ label: 'Portafolio', href: siteLoader.withBase('/galeria/'), module: 'gallery' });
    }
    if (content.testimonials) {
      items.push({ label: 'Testimonios', href: `${home}#testimonios`, module: 'sections' });
    }
    if (cap.modules.blog.status === 'ENABLED' && cap.modules.blog.items.length > 0) {
      items.push({ label: 'Diario', href: siteLoader.withBase('/blog/'), module: 'blog' });
    }
    if (content.ctaBanner || content.contact) {
      items.push({ label: 'Contacto', href: `${home}#contacto`, module: 'sections' });
    }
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
