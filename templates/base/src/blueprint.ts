import {
  SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  type SiteSectionBlueprint,
} from '@ikedadev/sdk';
import {
  createSeoSettingsSchema,
  createSeoSettingsValues,
  type GlobalSeoDefaults,
} from '@kropy/astro-kit/seo-schema';
import {
  SITE_MANIFEST_SCHEMA_VERSION,
  type SiteManifest,
} from '@kropy/astro-kit/manifest';

export const manifest: SiteManifest = {
  schema_version: SITE_MANIFEST_SCHEMA_VERSION,
  id: 'base',
  tier: 'template',
  package_name: '@kropy/site-base',
  worker_name_default: 'kropy-site-base',
  runtime: {
    mode: 'static-only',
    adapter: 'none',
    compatibility_flags: [],
    build_env: ['IKEDA_API_URL', 'IKEDA_API_KEY', 'IKEDA_TENANT_ID', 'SITE_URL', 'SITE_BASE', 'SITE_THEME'],
    runtime_secrets: [],
    ssr_endpoints: [],
  },
  modules: {
    supported: ['sections', 'catalog', 'offers', 'blog', 'gallery'],
    inject_routes: {
      blog: true,
      gallery: true,
      notFound: true,
    },
  },
  slots: {
    'before-contact': ['gallery-preview', 'blog-preview'],
  },
  themes: {
    default: 'default',
    available: ['default', 'editorial', 'minimal'],
    supports_color_mode_toggle: false,
  },
};

export const BASE_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Sitio Base Kropy',
  defaultTitle: 'Sitio Base Kropy — Presencia digital rápida y administrable',
  defaultDescription:
    'Sitio web oficial administrable, rápido y optimizado para buscadores. Conoce nuestros servicios, galería, novedades y canales de contacto.',
};

/**
 * Single source of truth for `@kropy/site-base` dynamic `site_sections`.
 *
 * Exported as portable JSON via `pnpm blueprint:export base` for import in `portal/web`,
 * and reused directly by `src/lib/demo-data.ts` (with local `withBase(...)` image overrides).
 */
export const blueprint: SiteSectionBlueprint = {
  schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  template: 'base',
  sections: [
    {
      section_key: 'hero',
      title: 'Sitio Base Kropy',
      description: 'Plantilla oficial multi-tenant sobre Astro SSG y Cloudflare Workers Static Assets.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Ej. Bienvenidos',
        },
        {
          key: 'headline',
          label: 'Titular principal',
          type: 'text',
          required: true,
          placeholder: 'Presencia digital rápida, segura y administrable',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          type: 'textarea',
          required: false,
          placeholder: 'Breve descripción de tu propuesta de valor',
        },
        {
          key: 'cta_label',
          label: 'Texto botón principal',
          type: 'text',
          required: false,
          placeholder: 'Explorar servicios',
        },
        {
          key: 'cta_href',
          label: 'Enlace botón principal',
          type: 'text',
          required: false,
          placeholder: '#servicios o https://...',
          help_text: 'Acepta anclas internas (#servicios), rutas o URLs https://.',
        },
        {
          key: 'secondary_cta_label',
          label: 'Texto botón secundario',
          type: 'text',
          required: false,
          placeholder: 'Contactar',
        },
        {
          key: 'secondary_cta_href',
          label: 'Enlace botón secundario',
          type: 'text',
          required: false,
          placeholder: '#contacto o https://...',
          help_text: 'Acepta anclas internas (#contacto), rutas o URLs https://.',
        },
        {
          key: 'image_url',
          label: 'Imagen principal',
          type: 'image',
          required: false,
          help_text: 'Sube una imagen o ingresa una URL https:// válida.',
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de la imagen',
          type: 'text',
          required: false,
          placeholder: 'Descripción breve para accesibilidad',
        },
      ],
      content: {
        eyebrow: 'Modo Demo Local',
        headline: 'Presencia digital rápida, segura y administrable',
        subtitle:
          'Conecta las credenciales del tenant en tu entorno de build para cargar las secciones, servicios, galería y blog reales de tu negocio.',
        cta_label: 'Explorar servicios',
        cta_href: '#servicios',
        secondary_cta_label: 'Contactar',
        secondary_cta_href: '#contacto',
        image_url: '',
        image_alt: 'Espacio de trabajo moderno e iluminado',
      },
    },
    {
      section_key: 'about',
      title: 'Sobre Nosotros',
      description: 'Arquitectura modular diseñada para crecer con cada negocio.',
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Nuestra Propuesta',
        },
        {
          key: 'body',
          label: 'Descripción',
          type: 'textarea',
          required: false,
          placeholder: 'Cuenta brevemente la historia y propósito de tu negocio',
        },
        {
          key: 'body_html',
          label: 'Contenido enriquecido (opcional)',
          type: 'richtext',
          required: false,
        },
        {
          key: 'highlights',
          label: 'Puntos destacados',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'text',
              label: 'Punto destacado',
              type: 'text',
              required: true,
              placeholder: 'Ej. Atención personalizada',
            },
          ],
        },
        {
          key: 'image_url',
          label: 'Imagen de sección',
          type: 'image',
          required: false,
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de la imagen',
          type: 'text',
          required: false,
        },
      ],
      content: {
        eyebrow: 'Nuestra Propuesta',
        body: 'Cada sitio construido sobre Kropy hereda rendimiento óptimo, SEO semántico y control centralizado de contenidos sin exponer credenciales en el navegador.',
        body_html: '',
        highlights: [
          { text: 'Despliegue global en Cloudflare Workers Static Assets' },
          { text: 'Renderizado condicional según módulos activos' },
          { text: 'Temas intercambiables mediante CSS Custom Properties' },
        ],
        image_url: '',
        image_alt: '',
      },
    },
    {
      section_key: 'contact',
      title: 'Hablemos de tu proyecto',
      description: 'Estamos disponibles para responder tus consultas.',
      display_order: 99,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Contacto',
        },
        {
          key: 'email',
          label: 'Correo electrónico',
          type: 'email',
          required: false,
          placeholder: 'hola@tu-negocio.cl',
        },
        {
          key: 'phone',
          label: 'Teléfono',
          type: 'phone',
          required: false,
          placeholder: '+56 9 0000 0000',
        },
        {
          key: 'address',
          label: 'Dirección o ciudad',
          type: 'text',
          required: false,
          placeholder: 'Santiago, Chile',
        },
        {
          key: 'schedule',
          label: 'Horario de atención',
          type: 'text',
          required: false,
          placeholder: 'Lunes a Viernes, 09:00 a 18:00 hrs',
        },
        {
          key: 'cta_label',
          label: 'Texto del botón de contacto',
          type: 'text',
          required: false,
          placeholder: 'Escribir por correo',
        },
        {
          key: 'cta_href',
          label: 'Enlace del botón de contacto',
          type: 'text',
          required: false,
          placeholder: 'mailto:hola@tu-negocio.cl o https://wa.me/...',
          help_text: 'Acepta mailto:, tel:, anclas o URLs https://.',
        },
      ],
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
  ],
  settings: {
    template_id: 'base',
    schema_version: 1,
    schema: [
      {
        key: 'theme_preset',
        label: 'Estilo base',
        group: 'Apariencia',
        type: 'select',
        options: [
          { value: 'default', label: 'Estándar' },
          { value: 'editorial', label: 'Editorial' },
          { value: 'minimal', label: 'Minimal' },
        ],
        default: 'default',
      },
      {
        key: 'primary_color',
        label: 'Color principal',
        group: 'Colores',
        type: 'color',
        default: '#0F766E',
        help_text: 'Color principal para botones, enlaces y elementos destacados.',
      },
      {
        key: 'accent_color',
        label: 'Color de acento',
        group: 'Colores',
        type: 'color',
        default: '#0EA5E9',
        help_text: 'Color secundario de acento para detalles visuales.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        group: 'Identidad',
        type: 'image',
        help_text: 'Opcional. Sube un ícono PNG/SVG o ingresa una URL https:// válida.',
      },
      ...createSeoSettingsSchema(BASE_SEO_DEFAULTS),
    ],
    values: {
      theme_preset: 'default',
      primary_color: '#0F766E',
      accent_color: '#0EA5E9',
      ...createSeoSettingsValues(BASE_SEO_DEFAULTS),
    },
  },
};
