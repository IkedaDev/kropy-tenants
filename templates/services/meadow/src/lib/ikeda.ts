import {
  createDemoPublicOffers,
  formatMoney,
  type CatalogItemView,
  type PublicActiveOffer,
  type SiteNavigationItem,
  type TenantCapabilities,
} from '@kropy/astro-kit';
import { createSiteLoader } from '@kropy/engine/site-loader';
import { MEADOW_SEO_DEFAULTS, blueprint, manifest } from '../blueprint';
import {
  extractMeadowContent,
  type MeadowContent,
  type MeadowServiceItem,
  type MeadowTone,
} from './content';
import {
  DEMO_MEADOW_ARTICLES,
  DEMO_MEADOW_ARTICLE_SUMMARIES,
  DEMO_MEADOW_CALENDARS,
  DEMO_MEADOW_CATALOG_ITEMS,
  DEMO_MEADOW_GALLERIES,
  DEMO_MEADOW_SECTIONS,
} from './demo-data';

export type MeadowNavItem = SiteNavigationItem;

const SERVICE_TONES: MeadowTone[] = ['mint', 'coral', 'amber', 'sky'];
const SERVICE_ICONS = ['heart', 'syringe', 'tooth', 'bowl', 'paw', 'stethoscope'];

function mapCatalogServices(items: CatalogItemView[]): MeadowServiceItem[] {
  return items
    .filter((item) => item.item_type === 'SERVICE')
    .slice(0, 6)
    .map((item, idx) => {
      const meta = item.metadata ?? {};
      const iconKey =
        typeof meta.icon_key === 'string' && meta.icon_key.trim()
          ? meta.icon_key.trim().toLowerCase()
          : (SERVICE_ICONS[idx % SERVICE_ICONS.length] ?? 'heart');
      const rawTone = typeof meta.tone === 'string' ? meta.tone.trim().toLowerCase() : '';
      const tone: MeadowTone =
        rawTone === 'mint' || rawTone === 'coral' || rawTone === 'sky' || rawTone === 'amber'
          ? rawTone
          : (SERVICE_TONES[idx % SERVICE_TONES.length] ?? 'mint');

      return {
        id: item.id,
        iconKey,
        title: item.name,
        description: item.description ?? '',
        durationMinutes: item.duration_minutes,
        durationLabel: item.duration_minutes ? `${item.duration_minutes} min` : '',
        priceLabel: item.base_price > 0 ? formatMoney(item.base_price, item.currency) : '',
        basePrice: item.base_price,
        currency: item.currency || 'CLP',
        categoryId: item.category_id ?? null,
        tone,
      };
    });
}

export interface MeadowViewModel {
  content: MeadowContent;
  serviceItems: MeadowServiceItem[];
  productItems: CatalogItemView[];
  offers: PublicActiveOffer[];
  enableOrganicShapes: boolean;
}

export function deriveMeadowView(capabilities: TenantCapabilities): MeadowViewModel {
  const { context, isDemoMode, design, modules } = capabilities;
  const content = extractMeadowContent(modules.sections.data, {
    allowHttpUrls: context.allowHttpUrls,
  });

  const catalogServices =
    modules.catalog.status === 'ENABLED' ? mapCatalogServices(modules.catalog.items) : [];
  const serviceItems =
    catalogServices.length > 0 ? catalogServices : content.servicesIntro.fallbackItems;

  const productItems =
    modules.catalog.status === 'ENABLED'
      ? modules.catalog.items.filter((item) => item.item_type !== 'SERVICE').slice(0, 8)
      : [];

  const offers = isDemoMode
    ? createDemoPublicOffers({
        items: serviceItems,
        timezone: modules.booking.timezone,
        currency: serviceItems[0]?.currency ?? 'CLP',
        happyHourTargetScope: 'ITEMS',
      })
    : modules.offers.items;

  const enableOrganicShapes =
    typeof design.resolvedSettings.enable_organic_shapes === 'boolean'
      ? design.resolvedSettings.enable_organic_shapes
      : true;

  return {
    content,
    serviceItems,
    productItems,
    offers,
    enableOrganicShapes,
  };
}

const siteLoader = createSiteLoader({
  manifest,
  blueprintSettings: blueprint.settings,
  seoDefaults: MEADOW_SEO_DEFAULTS,
  defaultSiteName: 'Clínica Brisa',
  darkThemes: ['meadow-dark'],
  demoData: {
    sections: DEMO_MEADOW_SECTIONS,
    catalog: DEMO_MEADOW_CATALOG_ITEMS,
    articles: DEMO_MEADOW_ARTICLE_SUMMARIES,
    galleries: DEMO_MEADOW_GALLERIES,
    calendars: DEMO_MEADOW_CALENDARS,
    whatsappMode: 'GENERAL',
    timezone: 'America/Santiago',
  },
  demoDetails: {
    getArticleBySlug: (slug) => DEMO_MEADOW_ARTICLES.find((a) => a.slug === slug) ?? null,
    getGalleryBySlug: (slug) => DEMO_MEADOW_GALLERIES.find((g) => g.slug === slug) ?? null,
  },
  extraCssVars: ({ primaryColor, accentColor }) => ({
    ...(primaryColor
      ? {
          '--primary': primaryColor,
          '--primary-hover': `color-mix(in srgb, ${primaryColor} 84%, #000000)`,
          '--primary-soft': `color-mix(in srgb, ${primaryColor} 14%, transparent)`,
        }
      : {}),
    ...(accentColor
      ? {
          '--accent': accentColor,
          '--accent-hover': `color-mix(in srgb, ${accentColor} 84%, #000000)`,
          '--accent-soft': `color-mix(in srgb, ${accentColor} 14%, transparent)`,
        }
      : {}),
  }),
  buildNavItems: (cap) => {
    if (cap.siteStatus.suspended) return [];
    const content = extractMeadowContent(cap.modules.sections.data, {
      allowHttpUrls: cap.context.allowHttpUrls,
    });
    const catalogServices =
      cap.modules.catalog.status === 'ENABLED' ? mapCatalogServices(cap.modules.catalog.items) : [];
    const hasServices =
      catalogServices.length > 0 || content.servicesIntro.fallbackItems.length > 0;
    const hasProducts =
      cap.modules.catalog.status === 'ENABLED' &&
      cap.modules.catalog.items.some((i) => i.item_type !== 'SERVICE');

    const home = siteLoader.withBase('/');
    const items: SiteNavigationItem[] = [];
    if (hasServices) items.push({ label: 'Servicios', href: `${home}#servicios`, module: 'catalog' });
    if (hasProducts) items.push({ label: 'Tienda', href: `${home}#catalogo`, module: 'catalog' });
    if (content.about) items.push({ label: 'Nosotros', href: `${home}#nosotros`, module: 'sections' });
    if (cap.modules.gallery.status === 'ENABLED' && cap.modules.gallery.items.length > 0) {
      items.push({ label: 'Galería', href: siteLoader.withBase('/galeria/'), module: 'gallery' });
    }
    if (cap.modules.blog.status === 'ENABLED' && cap.modules.blog.items.length > 0) {
      items.push({ label: 'Recursos', href: siteLoader.withBase('/blog/'), module: 'blog' });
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
