import type {
  BlogArticleDetail,
  BlogArticleSummary,
  CatalogItemView,
  GallerySummary,
  SiteSectionsMap,
} from '@kropy/astro-kit';
import { withBase } from './base';

/**
 * Clean fallback dataset used ONLY when no IKEDA_API_URL / IKEDA_API_KEY
 * credentials are configured (local development and CI smoke builds).
 */
export const DEMO_SECTIONS: SiteSectionsMap = {
  hero: {
    id: 'demo-hero',
    section_key: 'hero',
    title: 'Sitio Base Kropy',
    description: 'Plantilla oficial multi-tenant sobre Astro SSG y Cloudflare Workers Static Assets.',
    display_order: 1,
    published_at: '2026-01-01T00:00:00Z',
    content: {
      eyebrow: 'Modo Demo Local',
      headline: 'Presencia digital rápida, segura y administrable',
      subtitle:
        'Conecta las credenciales del tenant en tu entorno de build para cargar las secciones, servicios, galería y blog reales de tu negocio.',
      cta_label: 'Explorar servicios',
      cta_href: '#servicios',
      secondary_cta_label: 'Contactar',
      secondary_cta_href: '#contacto',
      image_url: withBase('/images/hero-workspace.jpg'),
      image_alt: 'Espacio de trabajo moderno e iluminado',
    },
  },
  about: {
    id: 'demo-about',
    section_key: 'about',
    title: 'Sobre Nosotros',
    description: 'Arquitectura modular diseñada para crecer con cada negocio.',
    display_order: 2,
    published_at: '2026-01-01T00:00:00Z',
    content: {
      eyebrow: 'Nuestra Propuesta',
      body: 'Cada sitio construido sobre Kropy hereda rendimiento óptimo, SEO semántico y control centralizado de contenidos sin exponer credenciales en el navegador.',
      highlights: [
        'Despliegue global en Cloudflare Workers Static Assets',
        'Renderizado condicional según módulos activos',
        'Temas intercambiables mediante CSS Custom Properties',
      ],
    },
  },
  contact: {
    id: 'demo-contact',
    section_key: 'contact',
    title: 'Hablemos de tu proyecto',
    description: 'Estamos disponibles para responder tus consultas.',
    display_order: 99,
    published_at: '2026-01-01T00:00:00Z',
    content: {
      eyebrow: 'Contacto',
      email: 'hola@kropy.cl',
      phone: '+56 9 0000 0000',
      address: 'Santiago, Chile',
      schedule: 'Lunes a Viernes, 09:00 a 18:00 hrs',
      cta_label: 'Escribir por correo',
      cta_href: 'mailto:hola@kropy.cl',
    },
  },
};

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
