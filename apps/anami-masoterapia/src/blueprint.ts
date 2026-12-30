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
  id: 'anami-masoterapia',
  tier: 'enterprise',
  package_name: '@kropy/anami-masoterapia',
  worker_name_default: 'anami-web',
  runtime: {
    mode: 'hybrid-worker',
    adapter: 'cloudflare',
    compatibility_flags: ['nodejs_compat'],
    build_env: [
      'IKEDA_API_URL',
      'IKEDA_API_KEY',
      'IKEDA_TENANT_SLUG',
      'IKEDA_HOTEL_CATEGORY_ID',
      'SITE_URL',
    ],
    runtime_secrets: ['IKEDA_API_URL', 'IKEDA_API_KEY'],
    ssr_endpoints: [
      '/api/booking/availability',
      '/api/offers/quote',
      '/api/customer-auth/*',
      '/api/account/*',
    ],
  },
  modules: {
    supported: ['sections', 'catalog', 'offers', 'blog', 'booking', 'customer_auth'],
    inject_routes: {},
  },
  slots: {},
  themes: {
    default: 'anami-default',
    available: ['anami-default'],
    supports_color_mode_toggle: false,
  },
};

export const ANAMI_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Anami Masoterapia',
  defaultTitle: 'Masoterapia y Masajes Descontracturantes en Temuco | Anami',
  defaultDescription:
    'Masoterapia profesional y masajes descontracturantes en Temuco y Padre las Casas. Un espacio diseñado por Anette L. para reconectar con tu cuerpo y bienestar.',
};

/**
 * Portable blueprint for `@kropy/anami-masoterapia` (`apps/anami-masoterapia`).
 *
 * Kept in 1:1 parity with `src/lib/ikeda.ts` (`getPublishedSections`) and
 * `src/utils/data.ts` (`defaultLandingSections`), while adhering strictly to
 * `content-api` constraints:
 * - All `section_key` and `fields_schema[*].key` strictly follow `snake_case`.
 * - Maximum `repeater` depth is 1 (`hotel.features`).
 * - Internal anchors (`#servicios`) use `type: 'text'` (never `type: 'url'`).
 * - Image fields in `content` use valid `https://` URLs or `""` (never relative `/images/...`).
 * - All sections set `is_structure_locked: true` to protect the Astro contract.
 */
export const blueprint: SiteSectionBlueprint = {
  schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  template: 'anami-masoterapia',
  sections: [
    {
      section_key: 'hero',
      title: 'Portada Principal',
      description: 'Titular principal, subtítulo, insignia visual, botón ancla e imagen de portada.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'accent',
          label: 'Palabra destacada',
          type: 'text',
          required: true,
          placeholder: 'Natural',
        },
        {
          key: 'title',
          label: 'Titular principal',
          type: 'text',
          required: true,
          placeholder: 'Bienestar y equilibrio',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          type: 'textarea',
          required: true,
          placeholder: 'Masoterapia profesional en Temuco y Padre las Casas.',
        },
        {
          key: 'image_url',
          label: 'Imagen de portada',
          type: 'image',
          required: false,
          help_text: 'Sube una imagen o ingresa una URL https:// válida.',
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de portada',
          type: 'text',
          required: false,
          placeholder: 'Anami Masoterapia Hero',
        },
        {
          key: 'badge_text',
          label: 'Texto de insignia flotante',
          type: 'textarea',
          required: false,
          placeholder: 'Relax &\nRenew',
        },
        {
          key: 'link_text',
          label: 'Texto del enlace',
          type: 'text',
          required: false,
          placeholder: 'Conoce más',
        },
        {
          key: 'link_href',
          label: 'Destino del enlace',
          type: 'text',
          required: false,
          placeholder: '#servicios',
          help_text: 'Acepta anclas internas (#servicios), rutas (/agenda) o URLs https://.',
        },
      ],
      content: {
        accent: 'Natural',
        title: 'Bienestar y equilibrio',
        subtitle:
          'Masoterapia profesional en Temuco y Padre las Casas. Un espacio diseñado para reconectar con tu cuerpo.',
        image_url: 'https://i.imgur.com/G48cSaP.jpeg',
        image_alt: 'Anami Masoterapia Hero',
        badge_text: 'Relax &\nRenew',
        link_text: 'Conoce más',
        link_href: '#servicios',
      },
    },
    {
      section_key: 'bio',
      title: 'Biografía de la Masoterapeuta',
      description: 'Presentación personal de Anette L., trayectoria, firma y fotografía editorial.',
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'name',
          label: 'Saludo o nombre',
          type: 'text',
          required: true,
          placeholder: 'Hola, soy Anette',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo o especialidad',
          type: 'text',
          required: true,
          placeholder: 'Masoterapeuta Certificada',
        },
        {
          key: 'description',
          label: 'Descripción biográfica',
          type: 'richtext',
          required: true,
        },
        {
          key: 'signature',
          label: 'Firma',
          type: 'text',
          required: false,
          placeholder: 'Anette L.',
        },
        {
          key: 'image_url',
          label: 'Fotografía de retrato',
          type: 'image',
          required: false,
          help_text: 'Sube una imagen o ingresa una URL https:// válida. Si se omite, se usa la foto local.',
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de fotografía',
          type: 'text',
          required: false,
          placeholder: 'Anette L., masoterapeuta certificada de Anami Masoterapia',
        },
      ],
      content: {
        name: 'Hola, soy Anette',
        subtitle: 'Masoterapeuta Certificada',
        description:
          'El masaje no es solo una técnica, es una forma de comunicación silenciosa. Con 3 años de experiencia, me dedico a crear espacios de pausa en un mundo acelerado, especializándome en aliviar la tensión crónica y restaurar la vitalidad.',
        signature: 'Anette L.',
        image_url: '',
        image_alt:
          'Anette L., masoterapeuta certificada de Anami Masoterapia en Temuco y Padre las Casas',
      },
    },
    {
      section_key: 'services',
      title: 'Cabecera de Servicios',
      description: 'Encabezado de la grilla de servicios (el catálogo de masajes se administra en Catálogo).',
      display_order: 3,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'subtitle',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Servicios Destacados',
        },
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Encuentra el masaje perfecto para ti',
        },
      ],
      content: {
        subtitle: 'Servicios Destacados',
        title: 'Encuentra el masaje perfecto para ti',
      },
    },
    {
      section_key: 'hotel',
      title: 'Experiencia Hotel / Tierra del Sur',
      description: 'Bloque especial de alianza con hotel, descripción enriquecida, foto y beneficios clave.',
      display_order: 4,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la experiencia',
          type: 'text',
          required: true,
          placeholder: 'Experiencia Tierra del Sur',
        },
        {
          key: 'description',
          label: 'Descripción',
          type: 'richtext',
          required: true,
        },
        {
          key: 'image_url',
          label: 'Imagen de la experiencia',
          type: 'image',
          required: false,
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de imagen',
          type: 'text',
          required: false,
          placeholder: 'Experiencia Tierra del Sur',
        },
        {
          key: 'features',
          label: 'Pilares destacados',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'icon',
              label: 'Ícono (renovacion, alivio, vitalidad)',
              type: 'text',
              required: true,
              placeholder: 'renovacion',
            },
            {
              key: 'label',
              label: 'Etiqueta',
              type: 'text',
              required: true,
              placeholder: 'Renovación',
            },
          ],
        },
      ],
      content: {
        title: 'Experiencia Tierra del Sur',
        description:
          'Complementa tu estadía con un masaje express. Sesiones diseñadas para revitalizar tu energía después de un día de turismo o spa. El complemento perfecto para tu descanso.',
        image_url:
          'https://raw.githubusercontent.com/IkedaDev/anami-masoterapia-old/refs/heads/main/src/assets/images/p3-s1-1.jpg',
        image_alt: 'Experiencia Tierra del Sur',
        features: [
          { icon: 'renovacion', label: 'Renovación' },
          { icon: 'alivio', label: 'Alivio' },
          { icon: 'vitalidad', label: 'Vitalidad' },
        ],
      },
    },
    {
      section_key: 'cta',
      title: 'Llamado a la Acción (Reserva)',
      description: 'Tarjeta destacada de reserva por WhatsApp con imagen lateral.',
      display_order: 5,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'tag',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: 'Experiencia Wellness',
        },
        {
          key: 'title',
          label: 'Título del llamado',
          type: 'text',
          required: true,
          placeholder: 'Reserva tu momento',
        },
        {
          key: 'text',
          label: 'Descripción',
          type: 'textarea',
          required: true,
        },
        {
          key: 'button_text',
          label: 'Texto del botón',
          type: 'text',
          required: true,
          placeholder: 'Agendar ahora',
        },
        {
          key: 'image_url',
          label: 'Imagen del bloque',
          type: 'image',
          required: false,
        },
        {
          key: 'image_alt',
          label: 'Texto alternativo de imagen',
          type: 'text',
          required: false,
          placeholder: 'Relajación Anami',
        },
        {
          key: 'phone',
          label: 'Teléfono WhatsApp (opcional; hereda Contacto si queda vacío)',
          type: 'phone',
          required: false,
          placeholder: '+56 9 6356 4897',
        },
      ],
      content: {
        tag: 'Experiencia Wellness',
        title: 'Reserva tu momento',
        text: 'Regálate un respiro y desconecta del estrés diario. Un espacio diseñado para tu bienestar total.',
        button_text: 'Agendar ahora',
        image_url: 'https://i.imgur.com/d3kIHg2.jpeg',
        image_alt: 'Relajación Anami',
        phone: '+56 9 6356 4897',
      },
    },
    {
      section_key: 'contact',
      title: 'Contacto y Ubicaciones',
      description: 'Teléfono principal, correo, Instagram y direcciones en Temuco y Padre las Casas.',
      display_order: 6,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'tag',
          label: 'Etiqueta superior',
          type: 'text',
          required: false,
          placeholder: '¿Hablamos?',
        },
        {
          key: 'title',
          label: 'Título de sección',
          type: 'text',
          required: true,
          placeholder: 'Ponte en contacto',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          type: 'textarea',
          required: false,
          placeholder: 'Estamos aquí para acompañarte en tu camino al bienestar.',
        },
        {
          key: 'phone',
          label: 'Teléfono / WhatsApp',
          type: 'phone',
          required: true,
          placeholder: '+56 9 6356 4897',
        },
        {
          key: 'email',
          label: 'Correo electrónico',
          type: 'email',
          required: false,
          placeholder: 'annetesepulvedal@gmail.com',
        },
        {
          key: 'instagram',
          label: 'Usuario de Instagram',
          type: 'text',
          required: false,
          placeholder: '@anami_masoterapia_',
        },
        {
          key: 'address',
          label: 'Direcciones de atención',
          type: 'text',
          required: false,
          placeholder: 'Newuen Antu 962, Temuco / Manuel Ladino Curiqueo 1212, Padre las Casas',
        },
      ],
      content: {
        tag: '¿Hablamos?',
        title: 'Ponte en contacto',
        subtitle: 'Estamos aquí para acompañarte en tu camino al bienestar.',
        phone: '+56 9 6356 4897',
        email: 'annetesepulvedal@gmail.com',
        instagram: '@anami_masoterapia_',
        address: 'Newuen Antu 962, Temuco / Manuel Ladino Curiqueo 1212, Padre las Casas',
      },
    },
  ],
  settings: {
    template_id: 'anami-masoterapia',
    schema_version: 1,
    schema: [
      {
        key: 'primary_color',
        label: 'Color principal (Terracota)',
        group: 'Colores',
        type: 'color',
        default: '#C47F6B',
        help_text: 'Usado en subtítulos, firma, enlaces y detalles de marca.',
      },
      {
        key: 'primary_dark_color',
        label: 'Color de acento y botones (CTAs)',
        group: 'Colores',
        type: 'color',
        default: '#9C5642',
        help_text: 'Usado en botones principales y estados activos (contraste WCAG AA con texto blanco).',
      },
      {
        key: 'background_color',
        label: 'Color de fondo principal',
        group: 'Colores',
        type: 'color',
        default: '#FFFCFA',
        help_text: 'Fondo cálido global del sitio web.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        group: 'Identidad',
        type: 'image',
        media_context: 'branding',
        help_text: 'Opcional. Sube un ícono PNG/SVG/ICO o ingresa una URL https:// válida.',
      },
      {
        key: 'show_floating_whatsapp',
        label: 'Mostrar botón flotante de WhatsApp',
        group: 'Identidad',
        type: 'boolean',
        default: true,
        help_text: 'Muestra el acceso directo flotante a WhatsApp en las páginas públicas.',
      },
      ...createSeoSettingsSchema(ANAMI_SEO_DEFAULTS),
    ],
    values: {
      primary_color: '#C47F6B',
      primary_dark_color: '#9C5642',
      background_color: '#FFFCFA',
      show_floating_whatsapp: true,
      ...createSeoSettingsValues(ANAMI_SEO_DEFAULTS),
    },
  },
};

export default blueprint;
