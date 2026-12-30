import {
  formatMoney,
  type SiteNavigationItem,
  type TenantCapabilities,
} from '@kropy/astro-kit';
import { createSiteLoader } from '@kropy/engine/site-loader';
import { DARKROOM_SEO_DEFAULTS, blueprint, manifest } from '../blueprint';
import {
  extractDarkroomContent,
  type DarkroomContent,
  type DarkroomOfferingItem,
} from './content';
import {
  DEMO_DARKROOM_ARTICLES,
  DEMO_DARKROOM_ARTICLE_SUMMARIES,
  DEMO_DARKROOM_CATALOG_ITEMS,
  DEMO_DARKROOM_GALLERIES,
  DEMO_DARKROOM_SECTIONS,
} from './demo-data';

export type DarkroomNavItem = SiteNavigationItem;

export interface DarkroomViewModel {
  content: DarkroomContent;
  effectiveOfferings: DarkroomOfferingItem[];
  enableFanTilt: boolean;
}

export function deriveDarkroomView(capabilities: TenantCapabilities): DarkroomViewModel {
  const { context, design, modules } = capabilities;
  const content = extractDarkroomContent(modules.sections.data, {
    allowHttpUrls: context.allowHttpUrls,
  });

  const effectiveOfferings: DarkroomOfferingItem[] =
    modules.catalog.status === 'ENABLED' && modules.catalog.items.length > 0
      ? modules.catalog.items.slice(0, 6).map((item) => ({
          title: item.name,
          description: item.description ?? '',
          priceLabel: formatMoney(item.base_price, item.currency),
          ctaLabel: 'Consultar',
          ctaHref: '#contacto',
        }))
      : (content.offerings?.items ?? []);

  const enableFanTilt =
    typeof design.resolvedSettings.enable_fan_tilt === 'boolean'
      ? design.resolvedSettings.enable_fan_tilt
      : true;

  return { content, effectiveOfferings, enableFanTilt };
}

const siteLoader = createSiteLoader({
  manifest,
  blueprintSettings: blueprint.settings,
  seoDefaults: DARKROOM_SEO_DEFAULTS,
  defaultSiteName: 'Lumbre Estudio',
  darkThemes: ['darkroom-dark'],
  demoData: {
    sections: DEMO_DARKROOM_SECTIONS,
    catalog: DEMO_DARKROOM_CATALOG_ITEMS,
    articles: DEMO_DARKROOM_ARTICLE_SUMMARIES,
    galleries: DEMO_DARKROOM_GALLERIES,
  },
  demoDetails: {
    getArticleBySlug: (slug) => DEMO_DARKROOM_ARTICLES.find((a) => a.slug === slug) ?? null,
    getGalleryBySlug: (slug) => DEMO_DARKROOM_GALLERIES.find((g) => g.slug === slug) ?? null,
  },
  extraCssVars: ({ accentColor }) =>
    accentColor
      ? {
          '--accent': accentColor,
          '--accent-hover': `color-mix(in srgb, ${accentColor} 84%, #000000)`,
          '--accent-text': `color-mix(in srgb, ${accentColor} 78%, #ffffff)`,
          '--accent-contrast': '#fffdf9',
          '--accent-soft': `color-mix(in srgb, ${accentColor} 16%, transparent)`,
        }
      : {},
  buildNavItems: (cap) => {
    if (cap.siteStatus.suspended) return [];
    const content = extractDarkroomContent(cap.modules.sections.data, {
      allowHttpUrls: cap.context.allowHttpUrls,
    });
    const hasOfferings =
      (cap.modules.catalog.status === 'ENABLED' && cap.modules.catalog.items.length > 0) ||
      (content.offerings?.items.length ?? 0) > 0;
    const home = siteLoader.withBase('/');
    const items: SiteNavigationItem[] = [];
    if (hasOfferings) items.push({ label: 'Programas', href: `${home}#programas`, module: 'catalog' });
    if (cap.modules.gallery.status === 'ENABLED' && cap.modules.gallery.items.length > 0) {
      items.push({ label: 'Portafolio', href: siteLoader.withBase('/galeria/'), module: 'gallery' });
    }
    if (content.about) items.push({ label: 'Nosotros', href: `${home}#nosotros`, module: 'sections' });
    if (cap.modules.blog.status === 'ENABLED' && cap.modules.blog.items.length > 0) {
      items.push({ label: 'Diario', href: siteLoader.withBase('/blog/'), module: 'blog' });
    }
    if (content.contact) items.push({ label: 'Contacto', href: `${home}#contacto`, module: 'sections' });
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
