import {
  withBase as kitWithBase,
  type BlogArticleDetail,
  type BlogArticleSummary,
  type CatalogItemView,
  type GallerySummary,
  type PublicWebCalendarSummary,
  type SiteSectionsMap,
} from '@kropy/astro-kit';
import { blueprint } from '../blueprint';

const withBase = (path: string) => kitWithBase(path, import.meta.env.BASE_URL);

/**
 * Local demo sections derived directly from `src/blueprint.ts` (single source of truth),
 * applying only root-relative local image overrides wrapped with `withBase(...)`.
 */
export function buildDemoSections(): SiteSectionsMap {
  const imageOverrides: Record<string, Record<string, unknown>> = {
    hero: {
      hero_image: withBase('/images/hero-pets.jpg'),
    },
    about: {
      image_url: withBase('/images/about-care.jpg'),
    },
    booking_banner: {
      image_url: withBase('/images/cta-booking.jpg'),
    },
  };

  const map: SiteSectionsMap = {};
  for (const sec of blueprint.sections) {
    const baseContent = (sec.content ?? {}) as Record<string, unknown>;
    const overrides = imageOverrides[sec.section_key] ?? {};
    map[sec.section_key] = {
      id: `demo-${sec.section_key}`,
      section_key: sec.section_key,
      title: sec.title,
      description: sec.description ?? null,
      display_order: sec.display_order ?? 0,
      content: { ...baseContent, ...overrides },
      published_at: '2026-12-01T10:00:00Z',
    };
  }
  return map;
}

export const DEMO_MEADOW_SECTIONS: SiteSectionsMap = buildDemoSections();

export const DEMO_MEADOW_CATALOG_ITEMS: CatalogItemView[] = [
  // Services (item_type: 'SERVICE')
  {
    id: 'demo-svc-preventivo',
    name: 'Control Preventivo',
    description: 'Examen físico completo, control de peso y plan de salud anual.',
    item_type: 'SERVICE',
    base_price: 22000,
    currency: 'CLP',
    duration_minutes: 30,
    image_url: null,
    gallery_urls: [],
    is_active: true,
    metadata: { icon_key: 'heart', tone: 'mint' },
  },
  {
    id: 'demo-svc-vacunacion',
    name: 'Vacunación Integral',
    description: 'Calendario actualizado para cachorros, gatitos y mascotas adultas.',
    item_type: 'SERVICE',
    base_price: 18000,
    currency: 'CLP',
    duration_minutes: 20,
    image_url: null,
    gallery_urls: [],
    is_active: true,
    metadata: { icon_key: 'syringe', tone: 'coral' },
  },
  {
    id: 'demo-svc-dental',
    name: 'Salud Dental',
    description: 'Evaluación periodontal, profilaxis y orientación de cuidado en casa.',
    item_type: 'SERVICE',
    base_price: 35000,
    currency: 'CLP',
    duration_minutes: 45,
    image_url: null,
    gallery_urls: [],
    is_active: true,
    metadata: { icon_key: 'tooth', tone: 'amber' },
  },
  {
    id: 'demo-svc-nutricion',
    name: 'Asesoría Nutricional',
    description: 'Pauta alimentaria adaptada a edad, actividad y requerimientos clínicos.',
    item_type: 'SERVICE',
    base_price: 24000,
    currency: 'CLP',
    duration_minutes: 30,
    image_url: null,
    gallery_urls: [],
    is_active: true,
    metadata: { icon_key: 'bowl', tone: 'sky' },
  },
  {
    id: 'demo-svc-etologia',
    name: 'Etología y Conducta',
    description: 'Sesión de orientación respetuosa para ansiedad y rutinas diarias.',
    item_type: 'SERVICE',
    base_price: 32000,
    currency: 'CLP',
    duration_minutes: 45,
    image_url: null,
    gallery_urls: [],
    is_active: true,
    metadata: { icon_key: 'paw', tone: 'mint' },
  },
  // Products (item_type: 'PRODUCT')
  {
    id: 'demo-prod-toy',
    name: 'Mordedor Botánico',
    description: 'Silicona de grado alimenticio para higiene dental y juego tranquilo.',
    item_type: 'PRODUCT',
    base_price: 12990,
    currency: 'CLP',
    image_url: withBase('/images/product-toy.jpg'),
    gallery_urls: [],
    is_active: true,
    metadata: { category: 'Enriquecimiento' },
  },
  {
    id: 'demo-prod-food',
    name: 'Alimento Natural Holístico',
    description: 'Fórmula balanceada libre de granos para digestión sensible.',
    item_type: 'PRODUCT',
    base_price: 28990,
    currency: 'CLP',
    image_url: withBase('/images/product-food.jpg'),
    gallery_urls: [],
    is_active: true,
    metadata: { category: 'Nutrición' },
  },
  {
    id: 'demo-prod-omega',
    name: 'Cápsulas Omega 3 & Piel',
    description: 'Suplemento marino puro para pelaje brillante y salud articular.',
    item_type: 'PRODUCT',
    base_price: 19990,
    currency: 'CLP',
    image_url: withBase('/images/product-supplement.jpg'),
    gallery_urls: [],
    is_active: true,
    metadata: { category: 'Suplementos' },
  },
  {
    id: 'demo-prod-bed',
    name: 'Cama Ortopédica Lino',
    description: 'Base ergonómica lavable con soporte lumbar para descanso profundo.',
    item_type: 'PRODUCT',
    base_price: 44990,
    currency: 'CLP',
    image_url: withBase('/images/product-bed.jpg'),
    gallery_urls: [],
    is_active: true,
    metadata: { category: 'Descanso' },
  },
];

export const DEMO_MEADOW_GALLERIES: GallerySummary[] = [
  {
    id: 'demo-gal-clinica',
    slug: 'nuestra-clinica',
    title: 'Espacios pensados para la calma',
    description:
      'Salas luminosas separadas para perros y gatos, acústica cuidada y equipamiento clínico moderno.',
    cover_image_url: withBase('/images/gallery-clinic.jpg'),
    published_at: '2026-11-12T10:00:00Z',
    category: 'Instalaciones',
    location: 'Providencia, Santiago',
    is_featured: true,
    display_order: 1,
    items_count: 3,
    images: [
      {
        id: 'gal-img-1',
        url: withBase('/images/gallery-clinic.jpg'),
        alt: 'Recepción y sala luminosa de Clínica Brisa con madera clara y plantas',
        title: 'Recepción y sala de espera serena',
        caption: 'Luz natural y zonas diferenciadas para reducir el estrés previo a la consulta.',
      },
      {
        id: 'gal-img-2',
        url: withBase('/images/gallery-checkup.jpg'),
        alt: 'Médica veterinaria examinando suavemente a un gatito naranja',
        title: 'Consulta felina amigable',
        caption: 'Manejo suave y tiempos sin apuro en cada control preventivo.',
      },
      {
        id: 'gal-img-3',
        url: withBase('/images/about-care.jpg'),
        alt: 'Veterinaria acompañando con cariño a un paciente canino',
        title: 'Trato cercano en cada visita',
        caption: 'Acompañamiento personalizado antes, durante y después de cada atención.',
      },
    ],
  },
  {
    id: 'demo-gal-pacientes',
    slug: 'pacientes-felices',
    title: 'Pacientes que nos inspiran',
    description:
      'Historias reales de recuperación, controles preventivos y visitas tranquilas junto a sus familias.',
    cover_image_url: withBase('/images/gallery-checkup.jpg'),
    published_at: '2026-11-28T10:00:00Z',
    category: 'Comunidad',
    location: 'Clínica Brisa',
    is_featured: true,
    display_order: 2,
    items_count: 2,
    images: [
      {
        id: 'gal-img-4',
        url: withBase('/images/gallery-checkup.jpg'),
        alt: 'Gatito tranquilo durante su primer control veterinario',
        title: 'Primer control de invierno',
        caption: 'Revisión completa de auscultación y calendario preventivo.',
      },
      {
        id: 'gal-img-5',
        url: withBase('/images/hero-pets.jpg'),
        alt: 'Golden retriever y gatito atigrado saludables',
        title: 'Controles preventivos al día',
        caption: 'Perros y gatos acompañados en todas las etapas de su vida.',
      },
    ],
  },
];

export const DEMO_MEADOW_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-art-1',
    slug: 'calendario-preventivo-anual-mascotas',
    title: 'Guía práctica del calendario preventivo anual para perros y gatos',
    excerpt:
      'Qué vacunas, controles dentales y exámenes de rutina conviene agendar cada año para detectar cambios a tiempo.',
    cover_image_url: withBase('/images/blog-prevention.jpg'),
    published_at: '2026-12-05T12:00:00Z',
    author_name: 'Dra. Sofía Morales',
    reading_time_minutes: 4,
    category_name: 'Prevención',
    tags: ['vacunación', 'control anual', 'bienestar'],
    content_html: `
      <p>La medicina preventiva es la herramienta más efectiva para regalar años de bienestar a nuestros compañeros. Un control anual —o semestral en mascotas mayores de siete años— permite detectar señales sutiles antes de que se transformen en urgencias.</p>
      <h2>1. Control físico integral y peso saludable</h2>
      <p>En cada visita evaluamos auscultación cardiopulmonar, mucosas, pelaje, articulaciones y condición corporal. Pequeñas variaciones de peso suelen ser el primer indicador de cambios metabólicos o dentales.</p>
      <h2>2. Vacunación y desparasitación al día</h2>
      <p>El esquema se adapta al estilo de vida de cada mascota: si sale a parques, convive con otros animales o permanece principalmente en interior.</p>
      <h2>3. Salud oral desde temprano</h2>
      <p>A partir de los tres años, revisar encías y acumulación de sarro evita molestias silenciosas al comer y protege la salud renal y cardíaca.</p>
    `,
    seo: {
      meta_title: 'Calendario preventivo anual para perros y gatos — Clínica Brisa',
      meta_description:
        'Guía práctica de controles preventivos, vacunas y salud dental para mascotas.',
      canonical_url: null,
      og_image_url: withBase('/images/blog-prevention.jpg'),
      noindex: false,
    },
  },
  {
    id: 'demo-art-2',
    slug: 'como-preparar-una-visita-veterinaria-sin-estres',
    title: 'Cómo preparar una visita veterinaria tranquila y sin estrés',
    excerpt:
      'Cinco hábitos sencillos en casa para que la jaula transportadora, el traslado y la consulta sean una experiencia positiva.',
    cover_image_url: withBase('/images/gallery-checkup.jpg'),
    published_at: '2026-11-22T15:30:00Z',
    author_name: 'Dr. Nicolás Herrera',
    reading_time_minutes: 3,
    category_name: 'Etología',
    tags: ['manejo amigable', 'gatos', 'perros'],
    content_html: `
      <p>Ir a la clínica no tiene por qué ser un momento tenso. La preparación comienza días antes, asociando los objetos de traslado con calma y recompensas.</p>
      <h2>Familiariza la transportadora</h2>
      <p>Déjala abierta en un rincón tranquilo con una manta que conserve el olor de casa. Así deja de ser sinónimo exclusivo de viajes.</p>
      <h2>Reserva horarios con calma</h2>
      <p>Agendar en línea te permite llegar sin largas esperas y coordinar salas silenciosas especialmente pensadas para pacientes sensibles.</p>
    `,
    seo: {
      meta_title: 'Cómo preparar una visita veterinaria sin estrés — Clínica Brisa',
      meta_description: 'Consejos prácticos de manejo amigable antes de acudir a tu consulta.',
      canonical_url: null,
      og_image_url: withBase('/images/gallery-checkup.jpg'),
      noindex: false,
    },
  },
];

export const DEMO_MEADOW_ARTICLE_SUMMARIES: BlogArticleSummary[] = DEMO_MEADOW_ARTICLES.map(
  ({ content_html: _html, seo: _seo, ...summary }) => summary,
);

export const DEMO_MEADOW_CALENDARS: PublicWebCalendarSummary[] = [
  {
    id: 'demo-cal-sofia',
    name: 'Agenda Dra. Sofía Morales',
    public_label: 'Dra. Sofía Morales',
    label: 'Dra. Sofía Morales',
    timezone: 'America/Santiago',
    slot_interval_minutes: 30,
    contact_phone: null,
    display_order: 0,
  },
  {
    id: 'demo-cal-nicolas',
    name: 'Agenda Dr. Nicolás Herrera',
    public_label: 'Dr. Nicolás Herrera',
    label: 'Dr. Nicolás Herrera',
    timezone: 'America/Santiago',
    slot_interval_minutes: 30,
    contact_phone: null,
    display_order: 1,
  },
];
