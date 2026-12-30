import {
  withBase as kitWithBase,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type CatalogItemView,
  type GallerySummary,
  type SiteSectionsMap,
} from '@kropy/astro-kit';
import { blueprint } from '../blueprint';

const withBase = (path: string) => kitWithBase(path, import.meta.env.BASE_URL);

/**
 * Local-only image overrides applied exclusively in demo fallback mode so
 * `src/blueprint.ts` stays free of relative `/images/...` paths rejected by `content-api`.
 */
const DEMO_LOCAL_IMAGE_OVERRIDES: Record<string, Record<string, string>> = {
  hero: {
    image_url: withBase('/images/hero-workspace.jpg'),
  },
};

function buildDemoSectionsFromBlueprint(): SiteSectionsMap {
  const sections: SiteSectionsMap = {};
  for (const item of blueprint.sections) {
    const baseContent = item.content ? { ...item.content } : {};
    const overrides = DEMO_LOCAL_IMAGE_OVERRIDES[item.section_key];
    sections[item.section_key] = {
      id: `demo-${item.section_key}`,
      section_key: item.section_key,
      title: item.title,
      description: item.description ?? null,
      display_order: item.display_order ?? 0,
      published_at: '2026-01-01T00:00:00Z',
      content: overrides ? { ...baseContent, ...overrides } : baseContent,
    };
  }
  return sections;
}

/**
 * Clean fallback dataset derived from `src/blueprint.ts` and used ONLY when no
 * IKEDA_API_URL / IKEDA_API_KEY credentials are configured (local dev & demo builds).
 */
export const DEMO_SECTIONS: SiteSectionsMap = buildDemoSectionsFromBlueprint();

export const DEMO_CATALOG: CatalogItemView[] = [
  {
    id: 'demo-service-1',
    name: 'Evaluación Inicial',
    description: 'Diagnóstico completo y plan personalizado según tus objetivos.',
    item_type: 'SERVICE',
    base_price: 25000,
    currency: 'CLP',
    duration_minutes: 45,
    image_url: null,
    gallery_urls: [],
    is_active: true,
  },
  {
    id: 'demo-service-2',
    name: 'Sesión Estándar',
    description: 'Atención profesional enfocada en resultados medibles.',
    item_type: 'SERVICE',
    base_price: 40000,
    currency: 'CLP',
    duration_minutes: 60,
    image_url: null,
    gallery_urls: [],
    is_active: true,
  },
];

export const DEMO_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-article-1',
    slug: 'bienvenida-a-tu-sitio-kropy',
    title: 'Bienvenida a tu nuevo sitio en Kropy',
    excerpt:
      'Este artículo de demostración muestra cómo se renderiza el módulo de blog cuando está activo.',
    cover_image_url: null,
    published_at: '2026-01-15T12:00:00Z',
    author_name: 'Equipo Kropy',
    reading_time_minutes: 2,
    category_name: 'Novedades',
    tags: ['kropy', 'guia'],
    content_html:
      '<p>Tu sitio está funcionando en <strong>modo demostración local</strong> porque no se configuraron credenciales de API en el entorno.</p><p>Al desplegar en Cloudflare Workers con las variables del tenant, este contenido será reemplazado automáticamente por los artículos publicados en tu panel.</p>',
    seo: {
      meta_title: 'Bienvenida a tu nuevo sitio en Kropy',
      meta_description: 'Artículo de demostración del módulo de blog de Kropy.',
      noindex: false,
    },
  },
];

export const DEMO_ARTICLE_SUMMARIES: BlogArticleSummary[] = DEMO_ARTICLES.map(
  ({ content_html: _html, seo: _seo, ...summary }) => summary,
);

export const DEMO_GALLERIES: GallerySummary[] = [];
