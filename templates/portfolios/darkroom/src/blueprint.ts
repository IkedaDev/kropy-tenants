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
  id: 'portfolio-darkroom',
  tier: 'template',
  package_name: '@kropy/tpl-portfolio-darkroom',
  worker_name_default: 'kropy-tpl-portfolio-darkroom',
  runtime: {
    mode: 'static-only',
    adapter: 'none',
    compatibility_flags: [],
    build_env: [
      'IKEDA_API_URL',
      'IKEDA_API_KEY',
      'IKEDA_TENANT_ID',
      'SITE_URL',
      'SITE_BASE',
      'SITE_THEME',
    ],
    runtime_secrets: [],
    ssr_endpoints: [],
  },
  modules: {
    supported: ['sections', 'catalog', 'blog', 'gallery'],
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
    default: 'darkroom-dark',
    available: ['darkroom-dark', 'darkroom-light'],
    supports_color_mode_toggle: true,
  },
};

export const DARKROOM_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Lumbre Estudio',
  defaultTitle: 'Lumbre Estudio — Cursos y Fotografía Editorial',
  defaultDescription:
    'Estudio de fotografía editorial, dirección visual y formación en línea. Explora nuestro portafolio de series, cursos y diario de cuarto oscuro.',
};

/**
 * Single source of truth for `@kropy/tpl-portfolio-darkroom` dynamic `site_sections`
 * and visual `site_settings`.
 *
 * Conforms strictly to `content-api` constraints:
 * - `snake_case` keys across all sections, fields, and settings
 * - Max repeater nesting depth = 1
 * - `type: "text"` for internal anchors / `mailto:` links
 * - `""` or valid `https://` URLs for `image` / `url` fields in sections
 *   (local `/images/...` overrides live in `src/lib/demo-data.ts`)
 * - `favicon_url` omitted from `default` and `values` (never `""`)
 */
export const blueprint: SiteSectionBlueprint = {
  schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  template: 'portfolio-darkroom',
  sections: [
    {
      section_key: 'hero',
      title: 'Portada Cinematográfica',
      description: 'Marca, titular protagonista sobre fotografía full-bleed y riel lateral de metadatos.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'brand_primary',
          label: 'Nombre de marca (peso fuerte)',
          type: 'text',
          required: true,
          placeholder: 'Lumbre',
        },
        {
          key: 'brand_secondary',
          label: 'Complemento de marca (peso ligero)',
          type: 'text',
          required: false,
          placeholder: 'Estudio',
        },
        {
          key: 'headline',
          label: 'Titular principal',
          type: 'text',
          required: true,
          placeholder: 'Domina el arte de la fotografía',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo bajo el titular',
          type: 'text',
          required: false,
          placeholder: 'cursos y dirección visual para mentes creativas',
        },
        {
          key: 'meta_left_1',
          label: 'Etiqueta lateral izquierda 1',
          type: 'text',
          required: false,
          placeholder: 'Cursos online',
        },
        {
          key: 'meta_left_2',
          label: 'Etiqueta lateral izquierda 2',
          type: 'text',
          required: false,
          placeholder: 'Educación visual',
        },
        {
          key: 'meta_right',
          label: 'Etiqueta lateral derecha',
          type: 'text',
          required: false,
          placeholder: 'Est. 2024',
        },
        {
          key: 'meta_link_label',
          label: 'Texto enlace lateral derecho',
          type: 'text',
          required: false,
          placeholder: 'Ver portafolio',
        },
        {
          key: 'meta_link_href',
          label: 'Destino enlace lateral derecho',
          type: 'text',
          required: false,
          placeholder: '#portafolio',
        },
        {
          key: 'header_cta_label',
          label: 'Texto botón principal del encabezado',
          type: 'text',
          required: false,
          placeholder: 'Inscribirme',
        },
        {
          key: 'header_cta_href',
          label: 'Destino botón principal del encabezado',
          type: 'text',
          required: false,
          placeholder: '#programas',
        },
        {
          key: 'cover_image_url',
          label: 'Fotografía de portada (full-bleed)',
          type: 'image',
          required: false,
          help_text: 'Fotografía oscura o de luz cálida dirigida (https://).',
        },
        {
          key: 'cover_image_alt',
          label: 'Texto alternativo de la portada',
          type: 'text',
          required: false,
        },
      ],
      content: {
        brand_primary: 'Lumbre',
        brand_secondary: 'Estudio',
        headline: 'Domina el arte de la fotografía',
        subtitle: 'cursos y dirección visual para mentes creativas',
        meta_left_1: 'Cursos online',
        meta_left_2: 'Educación fotográfica',
        meta_right: 'Est. 2024',
        meta_link_label: 'Ver portafolio',
        meta_link_href: '#portafolio',
        header_cta_label: 'Inscribirme',
        header_cta_href: '#programas',
        cover_image_url: '',
        cover_image_alt: 'Fotógrafa trabajando con luz cálida de estudio en cuarto oscuro',
      },
    },
    {
      section_key: 'portfolio_showcase',
      title: 'Portafolio en Abanico',
      description: 'Encabezado y llamado a la acción del bloque de muestras fotográficas.',
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Nuestro portafolio',
        },
        {
          key: 'lead_text',
          label: 'Declaración inferior',
          type: 'textarea',
          required: false,
          placeholder: 'Explora proyectos reales de nuestros estudiantes e instructores.',
        },
        {
          key: 'cta_label',
          label: 'Texto botón',
          type: 'text',
          required: false,
          placeholder: 'Ver portafolio',
        },
        {
          key: 'cta_href',
          label: 'Enlace botón',
          type: 'text',
          required: false,
          placeholder: '/galeria/',
        },
      ],
      content: {
        title: 'Nuestro portafolio',
        lead_text: 'Explora proyectos reales realizados por nuestros estudiantes e instructores.',
        cta_label: 'Ver portafolio',
        cta_href: '/galeria/',
      },
    },
    {
      section_key: 'offerings',
      title: 'Programas y Servicios',
      description: 'Bloque asimétrico con retrato vertical y lista indexada (respaldo si el módulo catálogo está inactivo).',
      display_order: 3,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Nuestros cursos',
        },
        {
          key: 'side_image_url',
          label: 'Retrato vertical lateral',
          type: 'image',
          required: false,
        },
        {
          key: 'side_image_alt',
          label: 'Texto alternativo del retrato',
          type: 'text',
          required: false,
        },
        {
          key: 'manifesto_quote',
          label: 'Cita editorial inferior',
          type: 'textarea',
          required: false,
        },
        {
          key: 'items',
          label: 'Lista de programas o servicios',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'title',
              label: 'Nombre del programa',
              type: 'text',
              required: true,
            },
            {
              key: 'description',
              label: 'Descripción breve',
              type: 'textarea',
              required: true,
            },
            {
              key: 'cta_label',
              label: 'Texto enlace',
              type: 'text',
              required: false,
              placeholder: 'Ver programa',
            },
            {
              key: 'cta_href',
              label: 'Enlace o ancla',
              type: 'text',
              required: false,
              placeholder: '#contacto',
            },
          ],
        },
      ],
      content: {
        title: 'Nuestros cursos',
        side_image_url: '',
        side_image_alt: 'Retrato editorial de instructora con cámara en iluminación cálida',
        manifesto_quote:
          'El mundo está lleno de historias esperando ser vistas. Aprende a capturarlas, narrarlas y descubrir tu propia mirada en el camino.',
        items: [
          {
            title: 'Fundamentos de Fotografía',
            description:
              'Construye una base sólida en luz natural, composición y exposición para disparar con total confianza.',
            cta_label: 'Ver curso',
            cta_href: '#contacto',
          },
          {
            title: 'Edición y Revelado Editorial',
            description:
              'Domina el color, el contraste cinematográfico y un flujo de trabajo profesional de principio a fin.',
            cta_label: 'Ver curso',
            cta_href: '#contacto',
          },
          {
            title: 'Dirección de Arte & Retrato',
            description:
              'Dirige sesiones editoriales memorables trabajando luz dirigida, narrativa visual y lenguaje corporal.',
            cta_label: 'Ver curso',
            cta_href: '#contacto',
          },
        ],
      },
    },
    {
      section_key: 'about',
      title: 'Sobre el Estudio',
      description: 'Presentación breve del enfoque curatorial, metodología y trayectoria.',
      display_order: 4,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Sobre nosotros',
        },
        {
          key: 'title',
          label: 'Titular',
          type: 'text',
          required: true,
          placeholder: 'Luz dirigida, oficio y mirada propia.',
        },
        {
          key: 'bio',
          label: 'Reseña',
          type: 'textarea',
          required: true,
        },
        {
          key: 'location',
          label: 'Ubicación / base',
          type: 'text',
          required: false,
          placeholder: 'Santiago & Valdivia · Clases en vivo y on-demand',
        },
      ],
      content: {
        eyebrow: 'Sobre Lumbre Estudio',
        title: 'Luz dirigida, oficio y mirada propia.',
        bio: 'Nacimos como un estudio de fotografía editorial y laboratorio de luz. Hoy acompañamos a fotógrafos y directores creativos a dominar tanto la técnica como la sensibilidad visual detrás de cada encuadre.',
        location: 'Santiago & Valdivia · Formación internacional en línea',
      },
    },
    {
      section_key: 'contact',
      title: 'Contacto',
      description: 'Datos de inscripción, encargos, redes sociales y pie de página.',
      display_order: 5,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de contacto',
          type: 'text',
          required: true,
          placeholder: 'Inscripciones y Encargos',
        },
        {
          key: 'subtitle',
          label: 'Mensaje breve',
          type: 'textarea',
          required: false,
        },
        {
          key: 'email',
          label: 'Correo electrónico',
          type: 'email',
          required: true,
          placeholder: 'hola@lumbrestudio.cl',
        },
        {
          key: 'phone',
          label: 'Teléfono (opcional)',
          type: 'phone',
          required: false,
          placeholder: '+56 9 8120 4400',
        },
        {
          key: 'location',
          label: 'Ubicación',
          type: 'text',
          required: false,
          placeholder: 'Santiago, Chile',
        },
        {
          key: 'availability_note',
          label: 'Nota de disponibilidad',
          type: 'text',
          required: false,
        },
        {
          key: 'social_links',
          label: 'Redes sociales',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'platform',
              label: 'Plataforma',
              type: 'text',
              required: false,
              placeholder: 'instagram',
            },
            {
              key: 'label',
              label: 'Nombre visible',
              type: 'text',
              required: true,
              placeholder: 'Instagram',
            },
            {
              key: 'url',
              label: 'URL del perfil',
              type: 'url',
              required: true,
              placeholder: 'https://instagram.com/lumbrestudio',
            },
          ],
        },
      ],
      content: {
        title: '¿Listo para dar el siguiente paso?',
        subtitle:
          'Escríbenos para resolver dudas sobre nuestros programas, mentorías privadas o comisiones editoriales.',
        email: 'hola@lumbrestudio.cl',
        phone: '+56 9 8120 4400',
        location: 'Santiago & Valdivia, Chile',
        availability_note: 'Próxima cohorte abierta · Respuesta en menos de 24 h',
        social_links: [
          { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/lumbrestudio' },
          { platform: 'behance', label: 'Behance', url: 'https://behance.net/lumbrestudio' },
          { platform: 'youtube', label: 'YouTube', url: 'https://youtube.com/@lumbrestudio' },
        ],
      },
    },
  ],
  settings: {
    template_id: 'portfolio/darkroom',
    schema_version: 1,
    schema: [
      {
        key: 'theme_preset',
        label: 'Atmósfera base',
        group: 'Apariencia',
        type: 'select',
        options: [
          { value: 'darkroom-dark', label: 'Obsidiana & Cobre (Dark)' },
          { value: 'darkroom-light', label: 'Galería Papel Cálido (Light)' },
        ],
        default: 'darkroom-dark',
      },
      {
        key: 'accent_color',
        label: 'Color de acento principal',
        group: 'Colores',
        type: 'color',
        default: '#B54A1C',
        help_text: 'Color de botones píldora, enlaces destacados e índices.',
      },
      {
        key: 'show_theme_toggle',
        label: 'Mostrar selector Oscuro / Claro',
        group: 'Interfaz',
        type: 'boolean',
        default: true,
        help_text: 'Si se desactiva, el sitio forzará siempre la atmósfera base configurada.',
      },
      {
        key: 'enable_fan_tilt',
        label: 'Abanico inclinado en portafolio',
        group: 'Apariencia',
        type: 'boolean',
        default: true,
        help_text: 'Activa o desactiva la rotación cinematográfica de las 4 tarjetas del portafolio.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        group: 'Identidad',
        type: 'image',
        help_text: 'Opcional. URL https:// de un ícono cuadrado.',
      },
      ...createSeoSettingsSchema(DARKROOM_SEO_DEFAULTS),
    ],
    values: {
      theme_preset: 'darkroom-dark',
      accent_color: '#B54A1C',
      show_theme_toggle: true,
      enable_fan_tilt: true,
      ...createSeoSettingsValues(DARKROOM_SEO_DEFAULTS),
    },
  },
};
