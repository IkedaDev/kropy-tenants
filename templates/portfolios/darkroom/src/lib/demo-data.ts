import type {
  BlogArticleDetail,
  BlogArticleSummary,
  CatalogItemView,
  GalleryDetail,
  SiteSectionsMap,
} from '@kropy/astro-kit';
import { blueprint } from '../blueprint';
import { withBase as kitWithBase } from '@kropy/astro-kit';
const withBase = (path: string) => kitWithBase(path, import.meta.env.BASE_URL);

function buildDemoSections(): SiteSectionsMap {
  const map: SiteSectionsMap = {};

  for (const sec of blueprint.sections) {
    const baseContent =
      sec.content && typeof sec.content === 'object' ? structuredClone(sec.content) : {};

    if (sec.section_key === 'hero') {
      baseContent.cover_image_url = withBase('/images/hero-editorial.webp');
    } else if (sec.section_key === 'offerings') {
      baseContent.side_image_url = withBase('/images/portrait-author.webp');
    }

    map[sec.section_key] = {
      id: `demo-darkroom-${sec.section_key}`,
      section_key: sec.section_key,
      title: sec.title,
      description: sec.description ?? null,
      display_order: sec.display_order ?? 0,
      content: baseContent,
      published_at: '2026-09-01T12:00:00.000Z',
    };
  }

  return map;
}

export const DEMO_DARKROOM_SECTIONS: SiteSectionsMap = buildDemoSections();

export const DEMO_DARKROOM_GALLERIES: GalleryDetail[] = [
  {
    id: 'demo-gal-retrato',
    slug: 'luz-de-taller',
    title: 'Luz de Taller',
    description:
      'Retratos en claro-oscuro trabajados con luz lateral de ventana y contraste de cuarto oscuro.',
    cover_image_url: withBase('/images/serie-retrato-01.webp'),
    published_at: '2026-08-22T10:00:00.000Z',
    category: 'Retrato Editorial',
    tags: ['Retrato', 'Claro-oscuro', 'Estudio'],
    location: 'Santiago, Chile',
    credit: 'Lumbre Estudio',
    event_date: '2026-08',
    is_featured: true,
    display_order: 1,
    items_count: 2,
    images: [
      {
        id: 'ret-1',
        url: withBase('/images/serie-retrato-01.webp'),
        alt: 'Retrato monocromo con luz direccional suave en estudio',
        title: 'Estudio de perfil I',
        caption: 'Luz natural filtrada a 45 grados, contraste medio.',
        credit: 'Lumbre Estudio',
        location: 'Santiago',
      },
      {
        id: 'ret-2',
        url: withBase('/images/serie-retrato-02.webp'),
        alt: 'Retrato editorial en penumbra cálida con textura cinematográfica',
        title: 'Estudio de perfil II',
        caption: 'Temperatura cálida en sombras profundas.',
        credit: 'Lumbre Estudio',
        location: 'Santiago',
      },
    ],
  },
  {
    id: 'demo-gal-territorio',
    slug: 'niebla-austral',
    title: 'Niebla Austral',
    description:
      'Paisaje de tonos ocres y sombras minerales capturados al atardecer en el sur y norte árido.',
    cover_image_url: withBase('/images/serie-territorio-01.webp'),
    published_at: '2026-07-18T10:00:00.000Z',
    category: 'Territorio',
    tags: ['Paisaje', 'Luz dorada', 'Documental'],
    location: 'Atacama & Los Lagos',
    credit: 'Lumbre Estudio',
    event_date: '2026-07',
    is_featured: true,
    display_order: 2,
    items_count: 2,
    images: [
      {
        id: 'ter-1',
        url: withBase('/images/serie-territorio-01.webp'),
        alt: 'Relieve y luz dorada rasante sobre paisaje mineral',
        title: 'Horizonte cálido',
        caption: 'Última hora de luz directa sobre relieves volcánicos.',
        credit: 'Lumbre Estudio',
        location: 'Atacama',
      },
      {
        id: 'ter-2',
        url: withBase('/images/serie-territorio-02.webp'),
        alt: 'Costa y niebla al atardecer en tonos siena',
        title: 'Bruma costera',
        caption: 'Exposición larga con filtro de densidad neutra.',
        credit: 'Lumbre Estudio',
        location: 'Costa Austral',
      },
    ],
  },
  {
    id: 'demo-gal-arquitectura',
    slug: 'geometrias-del-silencio',
    title: 'Geometrías del Silencio',
    description:
      'Ensayo fotográfico sobre hormigón, diagonales de sombra y arquitectura contemporánea.',
    cover_image_url: withBase('/images/serie-arquitectura-01.webp'),
    published_at: '2026-06-14T10:00:00.000Z',
    category: 'Arquitectura',
    tags: ['Arquitectura', 'Geometría', 'Luz'],
    location: 'Valparaíso & Santiago',
    credit: 'Lumbre Estudio',
    event_date: '2026-06',
    is_featured: false,
    display_order: 3,
    items_count: 3,
    images: [
      {
        id: 'arq-1',
        url: withBase('/images/serie-arquitectura-01.webp'),
        alt: 'Pabellón de hormigón cortado por luz diagonal',
        title: 'Pabellón Poniente',
        caption: 'Estudio de sombra arquitectónica a las 17:30 h.',
        credit: 'Lumbre Estudio',
        location: 'Santiago',
      },
      {
        id: 'arq-2',
        url: withBase('/images/serie-arquitectura-02.webp'),
        alt: 'Líneas estructurales en penumbra arquitectónica',
        title: 'Galería de acceso',
        caption: 'Lente descentrable 24 mm, trípode de campo.',
        credit: 'Lumbre Estudio',
        location: 'Santiago',
      },
      {
        id: 'arq-3',
        url: withBase('/images/serie-arquitectura-03.webp'),
        alt: 'Detalle geométrico de luz rasante sobre muro mineral',
        title: 'Umbral de luz',
        caption: 'Serie de detalle material y volumen.',
        credit: 'Lumbre Estudio',
        location: 'Valparaíso',
      },
    ],
  },
  {
    id: 'demo-gal-costa',
    slug: 'horizonte-mineral',
    title: 'Horizonte Mineral',
    description:
      'Estudio costero sobre acantilados, bruma marina y color cinematográfico en luz rasante.',
    cover_image_url: withBase('/images/serie-territorio-02.webp'),
    published_at: '2026-05-09T10:00:00.000Z',
    category: 'Territorio',
    tags: ['Costa', 'Color', 'Atardecer'],
    location: 'Chiloé, Chile',
    credit: 'Lumbre Estudio',
    event_date: '2026-05',
    is_featured: false,
    display_order: 4,
    items_count: 2,
    images: [
      {
        id: 'cos-1',
        url: withBase('/images/serie-territorio-02.webp'),
        alt: 'Acantilados costeros iluminados por luz cobriza del atardecer',
        title: 'Acantilado Sur',
        caption: 'Revelado en tonos cobrizos y negros profundos.',
        credit: 'Lumbre Estudio',
        location: 'Chiloé',
      },
      {
        id: 'cos-2',
        url: withBase('/images/serie-retrato-02.webp'),
        alt: 'Retrato ambiental bajo luz cálida del atardecer',
        title: 'Retrato de campo',
        caption: 'Luz natural sin modificadores artificiales.',
        credit: 'Lumbre Estudio',
        location: 'Chiloé',
      },
    ],
  },
];

export const DEMO_DARKROOM_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-dr-art-1',
    slug: 'esperar-la-luz-en-arquitectura',
    title: 'Esperar la luz: cómo leer las sombras antes de levantar la cámara',
    excerpt:
      'Por qué los veinte minutos más valiosos de una sesión editorial ocurren antes del primer disparo.',
    cover_image_url: withBase('/images/blog-cuarto-oscuro.webp'),
    published_at: '2026-08-14T10:00:00.000Z',
    author_name: 'Lumbre Estudio',
    reading_time_minutes: 4,
    category_name: 'Técnica & Luz',
    tags: ['Iluminación', 'Composición', 'Oficio'],
    content_html: `
      <p>La diferencia entre una toma correcta y una fotografía que detiene la mirada casi nunca está en la cámara: está en la dirección y cualidad de la sombra.</p>
      <h2>Observa la temperatura antes de medir exposición</h2>
      <p>Cuando trabajamos con luz rasante de tarde o ventanas estrechas, exponer para las altas luces protege la textura de la piel y deja que los negros respiren con profundidad cinematográfica.</p>
      <h2>Simplifica el encuadre</h2>
      <p>Retirar elementos distractores del fondo permite que el sujeto y la diagonal de luz sostengan toda la narrativa visual sin esfuerzo.</p>
    `,
    seo: {
      meta_title: 'Esperar la luz — Lumbre Estudio',
      meta_description: 'Cómo observar la dirección de la sombra antes de fotografiar.',
      noindex: false,
    },
  },
  {
    id: 'demo-dr-art-2',
    slug: 'secuencia-y-ritmo-en-una-exposicion',
    title: 'Secuencia y ritmo: cómo editar un portafolio fotográfico coherente',
    excerpt:
      'Criterios prácticos para descartar tomas redundantes y construir una narrativa visual sólida.',
    cover_image_url: withBase('/images/serie-arquitectura-02.webp'),
    published_at: '2026-07-02T10:00:00.000Z',
    author_name: 'Lumbre Estudio',
    reading_time_minutes: 5,
    category_name: 'Curaduría',
    tags: ['Portafolio', 'Edición', 'Narrativa'],
    content_html: `
      <p>Un portafolio memorable no muestra todo lo que fotografiaste, sino únicamente las imágenes que conversan entre sí con la misma voz.</p>
      <h2>Alterna planos generales con retratos íntimos</h2>
      <p>Combinar una escena abierta de territorio con un retrato de plano medio genera ritmo visual y mantiene el interés del espectador de principio a fin.</p>
    `,
    seo: {
      meta_title: 'Secuencia y ritmo en portafolio — Lumbre Estudio',
      meta_description: 'Guía de curaduría para fotógrafos y creativos visuales.',
      noindex: false,
    },
  },
];

export const DEMO_DARKROOM_ARTICLE_SUMMARIES: BlogArticleSummary[] = DEMO_DARKROOM_ARTICLES.map(
  ({ content_html: _html, seo: _seo, ...summary }) => summary,
);

export const DEMO_DARKROOM_CATALOG_ITEMS: CatalogItemView[] = [];
