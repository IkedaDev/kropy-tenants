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
  id: 'portfolio-terracotta',
  tier: 'template',
  package_name: '@kropy/tpl-portfolio-terracotta',
  worker_name_default: 'kropy-tpl-portfolio-terracotta',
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
    default: 'terracotta-warm',
    available: ['terracotta-warm', 'terracotta-espresso'],
    supports_color_mode_toggle: true,
  },
};

export const TERRACOTTA_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Camila Diseño',
  defaultTitle: 'Camila Diseño — Identidad de Marca e Ilustración Editorial',
  defaultDescription:
    'Portafolio de diseño gráfico, branding, packaging e ilustración editorial. Identidades visuales cálidas y memorables para marcas con propósito.',
};

/**
 * Single source of truth for `@kropy/tpl-portfolio-terracotta` dynamic `site_sections`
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
  template: 'portfolio-terracotta',
  sections: [
    {
      section_key: 'hero',
      title: 'Portada',
      description: 'Identidad de marca, titular expresivo, propuesta de valor e ilustración principal.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'brand_name',
          label: 'Nombre de marca o firma',
          type: 'text',
          required: true,
          placeholder: 'Camila',
        },
        {
          key: 'brand_subtitle',
          label: 'Subtítulo de marca',
          type: 'text',
          required: false,
          placeholder: 'ESTUDIO',
        },
        {
          key: 'greeting',
          label: 'Saludo manuscrito',
          type: 'text',
          required: false,
          placeholder: 'Hola, soy Camila',
        },
        {
          key: 'headline_prefix',
          label: 'Titular (parte principal)',
          type: 'text',
          required: true,
          placeholder: 'Creo sistemas visuales que',
        },
        {
          key: 'headline_accent',
          label: 'Titular (frase destacada manuscrita)',
          type: 'text',
          required: false,
          placeholder: 'cuentan historias.',
        },
        {
          key: 'summary',
          label: 'Descripción breve',
          type: 'textarea',
          required: false,
        },
        {
          key: 'primary_cta_label',
          label: 'Texto botón principal',
          type: 'text',
          required: false,
          placeholder: 'Ver proyectos',
        },
        {
          key: 'primary_cta_href',
          label: 'Enlace botón principal',
          type: 'text',
          required: false,
          placeholder: '#proyectos',
          help_text: 'Acepta anclas internas (#proyectos), rutas relativas (/galeria) o URLs https://.',
        },
        {
          key: 'secondary_cta_label',
          label: 'Texto botón secundario',
          type: 'text',
          required: false,
          placeholder: 'Descargar portafolio',
        },
        {
          key: 'secondary_cta_href',
          label: 'Enlace botón secundario',
          type: 'text',
          required: false,
          placeholder: '#contacto',
          help_text: 'Acepta anclas internas, mailto: o URL de descarga https://.',
        },
        {
          key: 'header_cta_label',
          label: 'Texto botón del encabezado',
          type: 'text',
          required: false,
          placeholder: 'Trabajemos juntos',
        },
        {
          key: 'header_cta_href',
          label: 'Enlace botón del encabezado',
          type: 'text',
          required: false,
          placeholder: '#contacto',
        },
        {
          key: 'hero_image_url',
          label: 'Ilustración o foto de portada',
          type: 'image',
          required: false,
          help_text: 'URL https:// de la imagen protagonista del hero.',
        },
        {
          key: 'hero_image_alt',
          label: 'Texto alternativo de portada',
          type: 'text',
          required: false,
        },
      ],
      content: {
        brand_name: 'Camila',
        brand_subtitle: 'DISEÑO',
        greeting: 'Hola, soy Camila',
        headline_prefix: 'Creo visuales que',
        headline_accent: 'cuentan historias.',
        summary:
          'Soy diseñadora gráfica e ilustradora editorial. Transformo ideas en identidades cálidas, memorables y llenas de carácter para marcas con propósito.',
        primary_cta_label: 'Ver mi trabajo',
        primary_cta_href: '#proyectos',
        secondary_cta_label: 'Conversemos',
        secondary_cta_href: '#contacto',
        header_cta_label: 'Trabajemos juntos',
        header_cta_href: '#contacto',
        hero_image_url: '',
        hero_image_alt: 'Ilustración de estudio creativo de diseño gráfico e ilustración',
      },
    },
    {
      section_key: 'about',
      title: 'Sobre mí',
      description: 'Retrato tipo Polaroid, filosofía de diseño y tres pilares de trabajo.',
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Sobre mí',
        },
        {
          key: 'title',
          label: 'Titular',
          type: 'text',
          required: true,
          placeholder: 'El diseño es cómo comunico ideas y emociones.',
        },
        {
          key: 'bio',
          label: 'Biografía',
          type: 'textarea',
          required: true,
        },
        {
          key: 'portrait_image_url',
          label: 'Retrato (marco Polaroid)',
          type: 'image',
          required: false,
        },
        {
          key: 'portrait_image_alt',
          label: 'Texto alternativo del retrato',
          type: 'text',
          required: false,
        },
        {
          key: 'cta_label',
          label: 'Texto botón',
          type: 'text',
          required: false,
          placeholder: 'Hablemos de tu marca',
        },
        {
          key: 'cta_href',
          label: 'Enlace botón',
          type: 'text',
          required: false,
          placeholder: '#contacto',
        },
        {
          key: 'highlights',
          label: 'Pilares de trabajo',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'icon_key',
              label: 'Ícono (pen | heart | spark | compass)',
              type: 'text',
              required: false,
              placeholder: 'pen',
            },
            {
              key: 'label',
              label: 'Descripción corta',
              type: 'text',
              required: true,
            },
          ],
        },
      ],
      content: {
        eyebrow: 'Sobre mí',
        title: 'El diseño es cómo comunico ideas y emociones.',
        bio: 'Creo que el buen diseño va mucho más allá de lo estético: se trata de claridad, calidez y propósito. Con más de 7 años de experiencia en branding, packaging e ilustración editorial, ayudo a marcas independientes a destacar con una voz visual propia.',
        portrait_image_url: '',
        portrait_image_alt: 'Retrato de Camila Soto en su estudio de diseño gráfico',
        cta_label: 'Conoce mi proceso',
        cta_href: '#servicios',
        highlights: [
          { icon_key: 'pen', label: 'Estética cálida y expresiva' },
          { icon_key: 'heart', label: 'Cuidado obsesivo por el detalle' },
          { icon_key: 'spark', label: 'Entregas claras y a tiempo' },
        ],
      },
    },
    {
      section_key: 'services',
      title: 'Servicios',
      description: 'Grilla de especialidades y disciplinas creativas ofrecidas.',
      display_order: 3,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Lo que hago',
        },
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Servicios que ofrezco',
        },
        {
          key: 'items',
          label: 'Lista de servicios',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'icon_key',
              label: 'Ícono (brand | graphic | illustration | social | packaging)',
              type: 'text',
              required: false,
              placeholder: 'brand',
            },
            {
              key: 'title',
              label: 'Nombre del servicio',
              type: 'text',
              required: true,
            },
            {
              key: 'description',
              label: 'Descripción breve',
              type: 'textarea',
              required: true,
            },
          ],
        },
      ],
      content: {
        eyebrow: 'Lo que hago',
        title: 'Servicios que ofrezco',
        items: [
          {
            icon_key: 'brand',
            title: 'Identidad de Marca',
            description:
              'Sistemas visuales completos —logotipo, paleta, tipografía y manual— diseñados para dejar una huella duradera.',
          },
          {
            icon_key: 'graphic',
            title: 'Diseño Gráfico',
            description:
              'Piezas editoriales, papelería y materiales impresos o digitales que comunican con claridad y coherencia.',
          },
          {
            icon_key: 'illustration',
            title: 'Ilustración Editorial',
            description:
              'Ilustraciones cálidas y originales para libros, empaques, campañas y productos que dan vida a cada historia.',
          },
          {
            icon_key: 'social',
            title: 'Diseño para Redes',
            description:
              'Sistemas de contenido visual y plantillas listas para publicar que hacen crecer tu comunidad con estilo.',
          },
        ],
      },
    },
    {
      section_key: 'toolkit',
      title: 'Habilidades y Herramientas',
      description: 'Matriz de herramientas principales y barras de dominio por especialidad.',
      display_order: 4,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Mi caja de herramientas',
        },
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Habilidades y Herramientas',
        },
        {
          key: 'tools',
          label: 'Herramientas',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'code',
              label: 'Sigla (2–3 letras)',
              type: 'text',
              required: true,
              placeholder: 'Ai',
            },
            {
              key: 'name',
              label: 'Nombre completo',
              type: 'text',
              required: true,
              placeholder: 'Illustrator',
            },
            {
              key: 'tone',
              label: 'Tono visual (terracotta | espresso | ochre | sage | plum | slate)',
              type: 'text',
              required: false,
              placeholder: 'terracotta',
            },
          ],
        },
        {
          key: 'skills',
          label: 'Barras de dominio',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'name',
              label: 'Especialidad',
              type: 'text',
              required: true,
              placeholder: 'Branding',
            },
            {
              key: 'level',
              label: 'Nivel (0 a 100)',
              type: 'number',
              required: true,
              placeholder: '95',
            },
          ],
        },
      ],
      content: {
        eyebrow: 'Mi caja de herramientas',
        title: 'Habilidades y Herramientas',
        tools: [
          { code: 'Ps', name: 'Photoshop', tone: 'slate' },
          { code: 'Ai', name: 'Illustrator', tone: 'terracotta' },
          { code: 'Id', name: 'InDesign', tone: 'plum' },
          { code: 'Fg', name: 'Figma', tone: 'sage' },
          { code: 'Pr', name: 'Procreate', tone: 'espresso' },
          { code: 'Ae', name: 'After Effects', tone: 'ochre' },
        ],
        skills: [
          { name: 'Branding e Identidad', level: 95 },
          { name: 'Tipografía Editorial', level: 90 },
          { name: 'Ilustración', level: 92 },
          { name: 'Diseño de Packaging', level: 88 },
          { name: 'Teoría del Color', level: 94 },
        ],
      },
    },
    {
      section_key: 'testimonials',
      title: 'Testimonios',
      description: 'Reseñas y palabras de clientes con tarjetas destacadas.',
      display_order: 5,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Palabras de clientes',
        },
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Lo que dicen mis clientes',
        },
        {
          key: 'items',
          label: 'Testimonios',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'quote',
              label: 'Cita del cliente',
              type: 'textarea',
              required: true,
            },
            {
              key: 'author_name',
              label: 'Nombre del cliente',
              type: 'text',
              required: true,
            },
            {
              key: 'author_role',
              label: 'Cargo o empresa',
              type: 'text',
              required: false,
            },
            {
              key: 'avatar_url',
              label: 'Foto del cliente (opcional)',
              type: 'image',
              required: false,
            },
          ],
        },
      ],
      content: {
        eyebrow: 'Palabras de clientes',
        title: 'Lo que dicen mis clientes',
        items: [
          {
            quote:
              'Camila transformó por completo la identidad de nuestra cafetería. Cada empaque y detalle gráfico transmite exactamente la calidez que queríamos compartir.',
            author_name: 'Sofía Herrera',
            author_role: 'Fundadora, Tostador Bruma',
            avatar_url: '',
          },
          {
            quote:
              'Creativa, ordenada y muy fácil de trabajar en equipo. Las entregas finales superaron nuestras expectativas y elevaron el valor percibido de la marca.',
            author_name: 'Martín Riquelme',
            author_role: 'Director Comercial, Colmena Sur',
            avatar_url: '',
          },
          {
            quote:
              'Tiene una sensibilidad única para el color y la ilustración. Escuchó cada idea con atención y la convirtió en una campaña visual inolvidable.',
            author_name: 'Valentina Lagos',
            author_role: 'Directora Editorial, Taller Raíz',
            avatar_url: '',
          },
        ],
      },
    },
    {
      section_key: 'cta_banner',
      title: 'Banner de Contacto',
      description: 'Franja destacada pre-footer para invitar a iniciar un proyecto.',
      display_order: 6,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'eyebrow',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Trabajemos juntos',
        },
        {
          key: 'title',
          label: 'Titular',
          type: 'text',
          required: true,
          placeholder: '¿Tienes un proyecto en mente?',
        },
        {
          key: 'description',
          label: 'Mensaje breve',
          type: 'textarea',
          required: false,
        },
        {
          key: 'cta_label',
          label: 'Texto del botón',
          type: 'text',
          required: false,
          placeholder: 'Escríbeme',
        },
        {
          key: 'cta_href',
          label: 'Enlace del botón',
          type: 'text',
          required: false,
          placeholder: 'mailto:hola@camilasoto.studio',
        },
        {
          key: 'illustration_url',
          label: 'Ilustración de postal (opcional)',
          type: 'image',
          required: false,
        },
        {
          key: 'illustration_alt',
          label: 'Texto alternativo de la ilustración',
          type: 'text',
          required: false,
        },
      ],
      content: {
        eyebrow: 'Trabajemos juntos',
        title: '¿Tienes un proyecto en mente?',
        description:
          'Me encantará conocer tus ideas, escuchar tu historia y darle forma visual a tu próxima marca o campaña.',
        cta_label: 'Iniciar conversación',
        cta_href: 'mailto:hola@camilasoto.studio',
        illustration_url: '',
        illustration_alt: 'Postal ilustrada con detalles botánicos y sello terracota',
      },
    },
    {
      section_key: 'contact',
      title: 'Contacto y Pie de Página',
      description: 'Datos de contacto directo, redes sociales y derechos en el pie de página.',
      display_order: 7,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'email',
          label: 'Correo de contacto',
          type: 'email',
          required: true,
          placeholder: 'hola@camilasoto.studio',
        },
        {
          key: 'phone',
          label: 'Teléfono o WhatsApp (opcional)',
          type: 'phone',
          required: false,
          placeholder: '+56 9 8420 1190',
        },
        {
          key: 'location',
          label: 'Ciudad / estudio',
          type: 'text',
          required: false,
          placeholder: 'Santiago & Valparaíso, Chile',
        },
        {
          key: 'copyright_text',
          label: 'Texto de derechos de autor',
          type: 'text',
          required: false,
          placeholder: '© 2026 Camila Soto. Todos los derechos reservados.',
        },
        {
          key: 'social_links',
          label: 'Redes sociales',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'label',
              label: 'Nombre visible',
              type: 'text',
              required: true,
              placeholder: 'Instagram',
            },
            {
              key: 'platform',
              label: 'Plataforma (instagram | behance | dribbble | linkedin | pinterest | web)',
              type: 'text',
              required: false,
              placeholder: 'instagram',
            },
            {
              key: 'url',
              label: 'URL del perfil',
              type: 'url',
              required: true,
              placeholder: 'https://instagram.com/camilasoto.studio',
            },
          ],
        },
      ],
      content: {
        email: 'hola@camilasoto.studio',
        phone: '+56 9 8420 1190',
        location: 'Santiago, Chile · Disponible remoto',
        copyright_text: '© 2026 Camila Soto Diseño. Todos los derechos reservados.',
        social_links: [
          {
            label: 'Instagram',
            platform: 'instagram',
            url: 'https://instagram.com/camilasoto.studio',
          },
          {
            label: 'Behance',
            platform: 'behance',
            url: 'https://behance.net/camilasoto',
          },
          {
            label: 'Dribbble',
            platform: 'dribbble',
            url: 'https://dribbble.com/camilasoto',
          },
          {
            label: 'LinkedIn',
            platform: 'linkedin',
            url: 'https://linkedin.com/in/camilasoto-diseno',
          },
        ],
      },
    },
  ],
  settings: {
    template_id: 'portfolio/terracotta',
    schema_version: 1,
    schema: [
      {
        key: 'theme_preset',
        label: 'Estilo visual',
        type: 'select',
        group: 'Apariencia',
        default: 'terracotta-warm',
        help_text: 'Selecciona entre papel crema cálido o estudio nocturno espresso.',
        options: [
          { value: 'terracotta-warm', label: 'Papel Crema & Terracota (Cálido)' },
          { value: 'terracotta-espresso', label: 'Estudio Nocturno (Espresso)' },
        ],
      },
      {
        key: 'accent_color',
        label: 'Color de acento principal',
        type: 'color',
        group: 'Apariencia',
        default: '#C45314',
        help_text: 'Color usado en botones principales, subrayados y franja de contacto.',
      },
      {
        key: 'show_theme_toggle',
        label: 'Mostrar selector de tema',
        type: 'boolean',
        group: 'Navegación',
        default: true,
        help_text: 'Permite al visitante alternar entre modo cálido y estudio nocturno.',
      },
      {
        key: 'show_decorative_accents',
        label: 'Mostrar trazos botánicos decorativos',
        type: 'boolean',
        group: 'Apariencia',
        default: true,
        help_text: 'Activa o desactiva los pequeños detalles ilustrativos en los márgenes.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        type: 'image',
        group: 'Identidad',
        help_text: 'URL https:// de un ícono cuadrado opcional. Si se omite se usa el ícono por defecto.',
      },
      ...createSeoSettingsSchema(TERRACOTTA_SEO_DEFAULTS),
    ],
    values: {
      theme_preset: 'terracotta-warm',
      accent_color: '#C45314',
      show_theme_toggle: true,
      show_decorative_accents: true,
      ...createSeoSettingsValues(TERRACOTTA_SEO_DEFAULTS),
    },
  },
};
