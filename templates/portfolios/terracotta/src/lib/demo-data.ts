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

/**
 * Derives local demo `site_sections` directly from `src/blueprint.ts` (single source of truth),
 * applying only local `withBase('/images/...')` image overrides for offline/demo previews.
 */
function buildDemoSections(): SiteSectionsMap {
  const map: SiteSectionsMap = {};

  for (const sec of blueprint.sections) {
    const baseContent =
      sec.content && typeof sec.content === 'object' ? structuredClone(sec.content) : {};

    if (sec.section_key === 'hero') {
      baseContent.hero_image_url = withBase('/images/hero-studio.svg');
    } else if (sec.section_key === 'about') {
      baseContent.portrait_image_url = withBase('/images/about-portrait.svg');
    } else if (sec.section_key === 'cta_banner') {
      baseContent.illustration_url = withBase('/images/cta-postcard.svg');
    } else if (sec.section_key === 'testimonials' && Array.isArray(baseContent.items)) {
      const avatars = [
        withBase('/images/avatar-01.svg'),
        withBase('/images/avatar-02.svg'),
        withBase('/images/avatar-03.svg'),
      ];
      baseContent.items = baseContent.items.map((item, idx) =>
        item && typeof item === 'object'
          ? { ...(item as Record<string, unknown>), avatar_url: avatars[idx] ?? '' }
          : item,
      );
    }

    map[sec.section_key] = {
      id: `demo-terracotta-${sec.section_key}`,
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

export const DEMO_TERRACOTTA_SECTIONS: SiteSectionsMap = buildDemoSections();

export const DEMO_TERRACOTTA_GALLERIES: GalleryDetail[] = [
  {
    id: 'demo-gal-bruma',
    slug: 'tostador-bruma',
    title: 'Tostador Bruma',
    description:
      'Sistema completo de identidad visual, empaques kraft y papelería cálida para una cafetería de especialidad en Valparaíso.',
    cover_image_url: withBase('/images/project-01.svg'),
    published_at: '2026-08-18T10:00:00.000Z',
    category: 'Identidad de Marca',
    tags: ['Branding', 'Packaging', 'Papelería'],
    location: 'Valparaíso, Chile',
    credit: 'Dirección de Arte · Camila Soto',
    event_date: '2026-08',
    is_featured: true,
    display_order: 1,
    items_count: 2,
    images: [
      {
        id: 'bruma-1',
        url: withBase('/images/project-01.svg'),
        alt: 'Bolsa kraft y vaso cerámico con emblema botánico para Tostador Bruma',
        title: 'Sistema de empaques para llevar',
        caption: 'Papel kraft reciclado, estampado en terracota mate y sello tipográfico.',
        credit: 'Camila Soto',
        location: 'Valparaíso',
      },
      {
        id: 'bruma-2',
        url: withBase('/images/blog-01.svg'),
        alt: 'Paleta de colores y pruebas tipográficas de Tostador Bruma',
        title: 'Exploración cromática y tipográfica',
        caption: 'Definición de tonos tostados, papel crema y jerarquía para carta de café.',
        credit: 'Camila Soto',
        location: 'Estudio Santiago',
      },
    ],
  },
  {
    id: 'demo-gal-flora',
    slug: 'flora-y-calma',
    title: 'Flora & Calma',
    description:
      'Serie de ilustraciones editoriales en gouache digital inspiradas en botánica nativa y calma cotidiana.',
    cover_image_url: withBase('/images/project-02.svg'),
    published_at: '2026-07-12T10:00:00.000Z',
    category: 'Serie de Ilustración',
    tags: ['Ilustración', 'Editorial', 'Prints'],
    location: 'Santiago, Chile',
    credit: 'Ilustración · Camila Soto',
    event_date: '2026-07',
    is_featured: true,
    display_order: 2,
    items_count: 2,
    images: [
      {
        id: 'flora-1',
        url: withBase('/images/project-02.svg'),
        alt: 'Ilustración editorial en tonos terracota y salvia sobre papel crema',
        title: 'Lámina principal — Jardín interior',
        caption: 'Ilustración en paleta cálida pensada para edición impresa en papel algodón.',
        credit: 'Camila Soto',
        location: 'Santiago',
      },
      {
        id: 'flora-2',
        url: withBase('/images/blog-02.svg'),
        alt: 'Bocetos botánicos y pruebas de papel en mesa de trabajo',
        title: 'Proceso de bocetos y pruebas',
        caption: 'Selección de texturas de papel y balance cromático antes de impresión.',
        credit: 'Camila Soto',
        location: 'Estudio Santiago',
      },
    ],
  },
  {
    id: 'demo-gal-colmena',
    slug: 'colmena-sur',
    title: 'Colmena Sur',
    description:
      'Diseño de packaging sostenible para miel orgánica y avena artesanal con ilustraciones botánicas en tinta espresso.',
    cover_image_url: withBase('/images/project-03.svg'),
    published_at: '2026-06-24T10:00:00.000Z',
    category: 'Diseño de Packaging',
    tags: ['Packaging', 'Sostenibilidad', 'Branding'],
    location: 'Puerto Varas, Chile',
    credit: 'Diseño de Empaque · Camila Soto',
    event_date: '2026-06',
    is_featured: false,
    display_order: 3,
    items_count: 2,
    images: [
      {
        id: 'colmena-1',
        url: withBase('/images/project-03.svg'),
        alt: 'Caja de cartón kraft para miel y avena orgánica Colmena Sur',
        title: 'Estuche kraft línea desayuno',
        caption: 'Impresión a dos tintas sobre cartulina reciclada de 350 g.',
        credit: 'Camila Soto',
        location: 'Puerto Varas',
      },
      {
        id: 'colmena-2',
        url: withBase('/images/blog-02.svg'),
        alt: 'Pruebas de troquel y etiquetas artesanales sobre escritorio de madera',
        title: 'Pruebas de troquel y etiquetas',
        caption: 'Ajustes de contraste y legibilidad para punto de venta.',
        credit: 'Camila Soto',
        location: 'Estudio Santiago',
      },
    ],
  },
  {
    id: 'demo-gal-cartel',
    slug: 'crear-sin-prisa',
    title: 'Crear Sin Prisa',
    description:
      'Colección de afiches ilustrados para festival independiente de diseño, ilustración y fanzines locales.',
    cover_image_url: withBase('/images/project-04.svg'),
    published_at: '2026-05-15T10:00:00.000Z',
    category: 'Diseño de Afiche',
    tags: ['Afiche', 'Ilustración', 'Cultura'],
    location: 'Concepción, Chile',
    credit: 'Afiche Oficial · Camila Soto',
    event_date: '2026-05',
    is_featured: false,
    display_order: 4,
    items_count: 1,
    images: [
      {
        id: 'cartel-1',
        url: withBase('/images/project-04.svg'),
        alt: 'Afiche ilustrado en tonos durazno y terracota con motivos florales',
        title: 'Afiche edición serigrafía',
        caption: 'Edición numerada impresa en serigrafía a tres tintas.',
        credit: 'Camila Soto',
        location: 'Concepción',
      },
    ],
  },
  {
    id: 'demo-gal-ruta',
    slug: 'ruta-sur',
    title: 'Ruta Sur',
    description:
      'Dirección de arte y sistema de plantillas sociales para revista digital de viajes lentos y hospedajes de autor.',
    cover_image_url: withBase('/images/project-05.svg'),
    published_at: '2026-04-08T10:00:00.000Z',
    category: 'Diseño para Redes',
    tags: ['Social Media', 'Dirección de Arte', 'Digital'],
    location: 'Remoto · Latinoamérica',
    credit: 'Dirección Digital · Camila Soto',
    event_date: '2026-04',
    is_featured: false,
    display_order: 5,
    items_count: 1,
    images: [
      {
        id: 'ruta-1',
        url: withBase('/images/project-05.svg'),
        alt: 'Mockup móvil de campaña editorial para redes sociales de Ruta Sur',
        title: 'Sistema de carruseles e historias',
        caption: 'Kit modular en Figma para el equipo editorial de Ruta Sur.',
        credit: 'Camila Soto',
        location: 'Santiago',
      },
    ],
  },
];

export const DEMO_TERRACOTTA_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-art-paletas',
    slug: 'como-construir-una-paleta-calida-que-funcione-en-impreso-y-digital',
    title: 'Cómo construir una paleta cálida que funcione en impreso y digital',
    excerpt:
      'Claves prácticas para equilibrar tonos tierra, papel crema y contrastes accesibles sin perder frescura en pantalla ni en imprenta.',
    cover_image_url: withBase('/images/blog-01.svg'),
    published_at: '2026-08-29T10:00:00.000Z',
    author_name: 'Camila Soto',
    reading_time_minutes: 4,
    category_name: 'Color & Branding',
    tags: ['Teoría del Color', 'Branding', 'Accesibilidad'],
    content_html: `
      <p>Las paletas inspiradas en pigmentos minerales —terracota, arcilla, espresso y papel algodón— transmiten cercanía inmediata, pero exigen cuidado técnico cuando pasan del papel a la pantalla.</p>
      <h2>1. Evita los grises fríos sobre fondos cálidos</h2>
      <p>Cuando la base es papel crema, el texto secundario nunca debería ser un gris azulado estándar. Afinar el neutro hacia un marrón desaturado mantiene la armonía visual y mejora la legibilidad prolongada.</p>
      <h2>2. Separa el color expresivo del color de lectura</h2>
      <p>Un naranja vibrante es excelente para acentos ilustrados, barras o detalles decorativos, pero para enlaces y botones con texto pequeño conviene oscurecerlo unos grados hasta superar con holgura el estándar WCAG AA.</p>
      <h2>3. Prueba siempre sobre dos soportes reales</h2>
      <p>Antes de cerrar un manual de marca, contrasta la paleta en pantalla con brillo medio y en una impresión en papel sin estucar. Ese ajuste temprano evita sorpresas al producir empaques o papelería.</p>
    `,
    seo: {
      meta_title: 'Cómo construir una paleta cálida — Camila Soto',
      meta_description:
        'Guía práctica para diseñar paletas cálidas accesibles para identidad de marca, impreso y web.',
      noindex: false,
    },
  },
  {
    id: 'demo-art-packaging',
    slug: 'detalles-tactiles-que-elevan-un-packaging-artesanal',
    title: 'Detalles táctiles que elevan un packaging artesanal sin inflar el presupuesto',
    excerpt:
      'Cómo elegir papeles, tintas planas y composiciones tipográficas honestas para marcas independientes que buscan memorabilidad.',
    cover_image_url: withBase('/images/blog-02.svg'),
    published_at: '2026-07-19T10:00:00.000Z',
    author_name: 'Camila Soto',
    reading_time_minutes: 5,
    category_name: 'Packaging',
    tags: ['Packaging', 'Impresión', 'Proceso'],
    content_html: `
      <p>Un gran empaque no depende de acabados complejos ni barnices costosos. Muchas veces la diferencia está en la elección del sustrato y en el espacio en blanco que deja respirar la marca.</p>
      <h2>Menos tintas, mayor carácter</h2>
      <p>Trabajar a una o dos tintas directas sobre cartulina kraft o papel reciclado abarata tirajes cortos y refuerza un lenguaje visual auténtico y reconocible en vitrina.</p>
      <h2>Ilustración como hilo conductor</h2>
      <p>Un pequeño sistema de íconos botánicos o sellos dibujados a mano permite escalar una línea completa de productos manteniendo coherencia sin rehacer la arquitectura del envase.</p>
    `,
    seo: {
      meta_title: 'Detalles táctiles en packaging artesanal — Camila Soto',
      meta_description:
        'Consejos de diseño gráfico para lograr empaques memorables y sostenibles en tirajes independientes.',
      noindex: false,
    },
  },
];

export const DEMO_TERRACOTTA_ARTICLE_SUMMARIES: BlogArticleSummary[] = DEMO_TERRACOTTA_ARTICLES.map(
  ({ content_html: _html, seo: _seo, ...summary }) => summary,
);

/**
 * Optional demo catalog items shown only when demo mode has catalog enabled or
 * when a tenant enables the `catalog` module in `ikedadev-platform`.
 * Left empty by default in the pure visual demo so the home matches the reference
 * rhythm verbatim; tenants with active catalog items automatically display the Packages section.
 */
export const DEMO_TERRACOTTA_CATALOG_ITEMS: CatalogItemView[] = [];
