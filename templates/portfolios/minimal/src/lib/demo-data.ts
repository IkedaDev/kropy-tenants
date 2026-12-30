import {
  withBase as kitWithBase,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type GallerySummary,
  type SiteSectionsMap,
} from '@kropy/astro-kit';
import { blueprint } from '../blueprint';

const withBase = (path: string) => kitWithBase(path, import.meta.env.BASE_URL);

const DEMO_PROJECT_IMAGES: Record<number, string> = {
  0: withBase('/images/project-transito.jpg'),
  1: withBase('/images/project-practicas.jpg'),
};

function buildDemoPortfolioSectionsFromBlueprint(): SiteSectionsMap {
  const sections: SiteSectionsMap = {};

  for (const item of blueprint.sections) {
    const content: Record<string, unknown> = item.content ? { ...item.content } : {};

    if (item.section_key === 'hero') {
      content.avatar_url = withBase('/images/avatar-camila.jpg');
    }

    if (item.section_key === 'projects' && Array.isArray(content.items)) {
      content.items = content.items.map((entry, idx) => {
        if (typeof entry !== 'object' || entry === null) return entry;
        const localImg = DEMO_PROJECT_IMAGES[idx];
        return localImg ? { ...(entry as Record<string, unknown>), image_url: localImg } : entry;
      });
    }

    sections[item.section_key] = {
      id: `demo-p-${item.section_key}`,
      section_key: item.section_key,
      title: item.title,
      description: item.description ?? null,
      display_order: item.display_order ?? 0,
      published_at: '2026-01-10T00:00:00Z',
      content,
    };
  }

  return sections;
}

/**
 * Realistic graduate/professional demo dataset derived from `src/blueprint.ts`
 * and used ONLY when no build credentials are configured (local dev & CI preview).
 */
export const DEMO_PORTFOLIO_SECTIONS: SiteSectionsMap = buildDemoPortfolioSectionsFromBlueprint();

export const DEMO_PORTFOLIO_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-p-article-1',
    slug: 'notas-de-mi-memoria-edge-web',
    title: 'Notas de mi memoria: sitios multi-tenant rápidos en el Edge',
    excerpt:
      'Lecciones aprendidas al diseñar plantillas estáticas desacopladas con cero JavaScript innecesario.',
    cover_image_url: withBase('/images/blog-edge.jpg'),
    published_at: '2026-01-20T10:00:00Z',
    author_name: 'Camila Rojas',
    reading_time_minutes: 3,
    category_name: 'Ingeniería',
    tags: ['astro', 'cloudflare', 'arquitectura'],
    content_html:
      '<p>Durante mi memoria de título exploré cómo mantener un único monorepo de plantillas capaz de desplegar decenas de sitios independientes con tiempos de carga cercanos a cero.</p><p>La clave estuvo en separar estrictamente la capa de datos sin estado global de los componentes visuales basados en tokens CSS.</p>',
    seo: {
      meta_title: 'Notas de mi memoria: sitios multi-tenant rápidos en el Edge',
      meta_description: 'Lecciones aprendidas diseñando arquitecturas web estáticas multi-tenant.',
      noindex: false,
    },
  },
];

export const DEMO_PORTFOLIO_ARTICLE_SUMMARIES: BlogArticleSummary[] =
  DEMO_PORTFOLIO_ARTICLES.map(({ content_html: _html, seo: _seo, ...summary }) => summary);

export const DEMO_PORTFOLIO_GALLERIES: GallerySummary[] = [
  {
    id: 'demo-p-gallery-1',
    slug: 'proceso-y-estudio',
    title: 'Proceso y Estudio',
    description:
      'Registro visual de sistemas tipográficos, retículas de trabajo y referencias arquitectónicas que guían cada proyecto.',
    cover_image_url: withBase('/images/gallery-estudio.jpg'),
    published_at: '2026-01-18T12:00:00Z',
    images: [
      {
        id: 'demo-p-img-1',
        url: withBase('/images/gallery-estudio.jpg'),
        alt: 'Escritorio minimalista de trabajo con cuadernos de papel marfil y laptop mostrando una retícula editorial',
        caption: 'Estudio de trabajo y prototipado de retículas digitales.',
      },
      {
        id: 'demo-p-img-2',
        url: withBase('/images/gallery-sistema.jpg'),
        alt: 'Pliegos impresos de grilla tipográfica suiza, regla metálica y muestras de tinta verde bosque',
        caption: 'Definición de escala tipográfica y pruebas de acento cromático.',
      },
      {
        id: 'demo-p-img-3',
        url: withBase('/images/gallery-arquitectura.jpg'),
        alt: 'Detalle arquitectónico minimalista en hormigón visto, piedra travertino y luz natural diagonal',
        caption: 'Estudio de proporción, luz y materiales como referencia visual.',
      },
    ],
  },
];
