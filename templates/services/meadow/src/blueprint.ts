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
  id: 'services-meadow',
  tier: 'template',
  package_name: '@kropy/tpl-services-meadow',
  worker_name_default: 'kropy-tpl-services-meadow',
  runtime: {
    mode: 'hybrid-worker',
    adapter: 'cloudflare',
    compatibility_flags: ['nodejs_compat'],
    build_env: [
      'IKEDA_API_URL',
      'IKEDA_API_KEY',
      'IKEDA_TENANT_ID',
      'SITE_URL',
      'SITE_BASE',
      'SITE_THEME',
    ],
    runtime_secrets: ['IKEDA_API_URL', 'IKEDA_API_KEY'],
    ssr_endpoints: ['/api/booking/availability', '/api/offers/quote'],
  },
  modules: {
    supported: ['sections', 'catalog', 'offers', 'blog', 'gallery', 'booking'],
    inject_routes: {
      blog: true,
      gallery: true,
      booking: true,
      notFound: true,
    },
  },
  slots: {
    'before-contact': ['gallery-preview', 'blog-preview'],
  },
  themes: {
    default: 'meadow-light',
    available: ['meadow-light', 'meadow-dark'],
    supports_color_mode_toggle: true,
  },
};

export const MEADOW_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Clínica Brisa',
  defaultTitle: 'Clínica Brisa — Medicina Veterinaria y Bienestar Animal',
  defaultDescription:
    'Medicina preventiva, controles clínicos, peluquería terapéutica y agenda en línea en un espacio sereno diseñado para el bienestar de tu mascota.',
};

/**
 * Single source of truth for `@kropy/tpl-services-meadow` (`templates/services/meadow`).
 *
 * - All `section_key` and `fields_schema[*].key` strictly follow `snake_case`.
 * - Maximum `repeater` depth is 1 (content-api limit).
 * - Image/URL fields in blueprint content are `""` (never relative `/images/...`).
 * - Internal anchors (`#contacto`) and routes (`/agendar/`) use `type: 'text'`.
 * - `settings.values` omits `favicon_url` (never `""`).
 */
export const blueprint: SiteSectionBlueprint = {
  schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  template: 'services-meadow',
  sections: [
    {
      section_key: 'hero',
      title: 'Portada Principal',
      description: 'Marca, titular principal, llamada a la acción y fotografía de portada.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'brand_name', label: 'Nombre de la marca', type: 'text', required: true },
        { key: 'brand_tagline', label: 'Subtítulo de marca', type: 'text', required: false },
        { key: 'kicker', label: 'Frase superior (kicker)', type: 'text', required: false },
        { key: 'headline_prefix', label: 'Titular principal', type: 'text', required: true },
        { key: 'headline_accent', label: 'Fragmento destacado del titular', type: 'text', required: false },
        { key: 'subtitle', label: 'Descripción breve', type: 'textarea', required: true },
        { key: 'primary_cta_label', label: 'Texto botón principal', type: 'text', required: false },
        { key: 'primary_cta_href', label: 'Enlace botón principal', type: 'text', required: false },
        { key: 'secondary_cta_label', label: 'Texto botón secundario', type: 'text', required: false },
        { key: 'secondary_cta_href', label: 'Enlace botón secundario', type: 'text', required: false },
        { key: 'hero_image', label: 'Imagen de portada', type: 'image', required: false },
        { key: 'hero_image_alt', label: 'Texto alternativo de portada', type: 'text', required: false },
      ],
      content: {
        brand_name: 'Clínica Brisa',
        brand_tagline: 'Medicina Veterinaria',
        kicker: 'Mascotas sanas, familias tranquilas',
        headline_prefix: 'Cuidado integral para tus',
        headline_accent: 'mejores amigos',
        subtitle:
          'Medicina preventiva, controles clínicos, peluquería terapéutica y nutrición especializada en un espacio sereno diseñado para el bienestar animal.',
        primary_cta_label: 'Agendar hora',
        primary_cta_href: '/agendar/',
        secondary_cta_label: 'Conocer servicios',
        secondary_cta_href: '#servicios',
        hero_image: '',
        hero_image_alt: 'Perro golden retriever y gatito atigrado saludables en Clínica Brisa',
      },
    },
    {
      section_key: 'highlights',
      title: 'Pilares de Atención',
      description: 'Banda de hasta 4 tarjetas destacadas bajo la portada.',
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'items',
          label: 'Tarjetas destacadas',
          type: 'repeater',
          required: true,
          fields: [
            { key: 'icon_key', label: 'Ícono (stethoscope, scissors, home, bag, heart, shield)', type: 'text', required: false },
            { key: 'title', label: 'Título', type: 'text', required: true },
            { key: 'description', label: 'Descripción breve', type: 'text', required: true },
            { key: 'tone', label: 'Tono visual (mint, coral, sky, amber)', type: 'text', required: false },
          ],
        },
      ],
      content: {
        items: [
          {
            icon_key: 'stethoscope',
            title: 'Medicina Clínica',
            description: 'Consultas generales, diagnóstico oportuno y seguimiento personalizado.',
            tone: 'mint',
          },
          {
            icon_key: 'scissors',
            title: 'Peluquería Suave',
            description: 'Baño dermatológico y manejo libre de estrés para cada etapa.',
            tone: 'coral',
          },
          {
            icon_key: 'home',
            title: 'Hospitalización Diurna',
            description: 'Monitoreo seguro, cálido y supervisado por médicos veterinarios.',
            tone: 'sky',
          },
          {
            icon_key: 'bag',
            title: 'Farmacia y Nutrición',
            description: 'Alimentos clínicos, suplementos y accesorios seleccionados.',
            tone: 'amber',
          },
        ],
      },
    },
    {
      section_key: 'about',
      title: 'Sobre Nosotros',
      description: 'Historia del equipo, diferenciadores clave y fotografía editorial.',
      display_order: 3,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'eyebrow', label: 'Etiqueta superior', type: 'text', required: false },
        { key: 'title_prefix', label: 'Título principal', type: 'text', required: true },
        { key: 'title_accent', label: 'Palabra destacada del título', type: 'text', required: false },
        { key: 'body', label: 'Descripción', type: 'textarea', required: true },
        { key: 'image_url', label: 'Fotografía de equipo', type: 'image', required: false },
        { key: 'image_alt', label: 'Texto alternativo', type: 'text', required: false },
        { key: 'cta_label', label: 'Texto de botón', type: 'text', required: false },
        { key: 'cta_href', label: 'Enlace de botón', type: 'text', required: false },
        {
          key: 'highlights',
          label: 'Atributos de confianza',
          type: 'repeater',
          required: false,
          fields: [
            { key: 'label', label: 'Atributo', type: 'text', required: true },
            { key: 'tone', label: 'Tono (amber, sky, mint, coral)', type: 'text', required: false },
          ],
        },
      ],
      content: {
        eyebrow: 'Sobre nosotros',
        title_prefix: 'Porque merecen atención',
        title_accent: 'cálida y experta',
        body:
          'Somos un equipo de médicas y médicos veterinarios dedicados a combinar medicina basada en evidencia con un trato sereno, respetuoso y transparente para cada familia.',
        image_url: '',
        image_alt: 'Médica veterinaria abrazando con cariño a un perro poodle en Clínica Brisa',
        cta_label: 'Ver horarios disponibles',
        cta_href: '/agendar/',
        highlights: [
          { label: 'Equipo con especialidad clínica', tone: 'amber' },
          { label: 'Manejo amigable sin estrés', tone: 'sky' },
          { label: 'Laboratorio y ecografía in-house', tone: 'mint' },
          { label: 'Seguimiento post-consulta', tone: 'coral' },
        ],
      },
    },
    {
      section_key: 'services_intro',
      title: 'Servicios y Especialidades',
      description: 'Cabecera del bloque de especialidades y lista de respaldo si el catálogo no tiene servicios.',
      display_order: 4,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'eyebrow', label: 'Etiqueta superior', type: 'text', required: false },
        { key: 'title', label: 'Título de sección', type: 'text', required: true },
        { key: 'subtitle', label: 'Subtítulo', type: 'textarea', required: false },
        {
          key: 'fallback_items',
          label: 'Especialidades de respaldo',
          type: 'repeater',
          required: false,
          fields: [
            { key: 'icon_key', label: 'Ícono (heart, syringe, tooth, bowl, paw, stethoscope)', type: 'text', required: false },
            { key: 'title', label: 'Nombre del servicio', type: 'text', required: true },
            { key: 'description', label: 'Descripción breve', type: 'text', required: false },
            { key: 'duration_label', label: 'Duración (ej. 30 min)', type: 'text', required: false },
            { key: 'price_label', label: 'Precio referencial', type: 'text', required: false },
            { key: 'tone', label: 'Tono (mint, coral, amber, sky)', type: 'text', required: false },
          ],
        },
      ],
      content: {
        eyebrow: 'Nuestros servicios',
        title: 'Cómo podemos ayudarte',
        subtitle:
          'Selecciona una especialidad para conocer su duración estimada y reservar un bloque disponible en nuestra agenda.',
        fallback_items: [
          {
            icon_key: 'heart',
            title: 'Control Preventivo',
            description: 'Examen físico completo, peso y plan de salud anual.',
            duration_label: '30 min',
            price_label: '$22.000',
            tone: 'mint',
          },
          {
            icon_key: 'syringe',
            title: 'Vacunación y Desparasitación',
            description: 'Calendario al día para cachorros, gatitos y adultos.',
            duration_label: '20 min',
            price_label: '$18.000',
            tone: 'coral',
          },
          {
            icon_key: 'tooth',
            title: 'Salud Dental',
            description: 'Evaluación periodontal y profilaxis ultrasónica.',
            duration_label: '45 min',
            price_label: '$35.000',
            tone: 'amber',
          },
          {
            icon_key: 'bowl',
            title: 'Asesoría Nutricional',
            description: 'Dietas clínicas y control de peso personalizado.',
            duration_label: '30 min',
            price_label: '$24.000',
            tone: 'sky',
          },
          {
            icon_key: 'paw',
            title: 'Etología y Conducta',
            description: 'Acompañamiento respetuoso para hábitos en casa.',
            duration_label: '45 min',
            price_label: '$32.000',
            tone: 'mint',
          },
        ],
      },
    },
    {
      section_key: 'catalog_intro',
      title: 'Tienda y Bienestar',
      description: 'Cabecera de la vitrina comercial alimentada por productos del catálogo.',
      display_order: 5,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'eyebrow', label: 'Etiqueta superior', type: 'text', required: false },
        { key: 'title', label: 'Título de sección', type: 'text', required: true },
        { key: 'subtitle', label: 'Subtítulo', type: 'textarea', required: false },
        { key: 'cta_label', label: 'Texto botón inferior', type: 'text', required: false },
        { key: 'cta_href', label: 'Enlace botón inferior', type: 'text', required: false },
      ],
      content: {
        eyebrow: 'Selección de clínica',
        title: 'Favoritos para su bienestar',
        subtitle:
          'Productos recomendados por nuestro equipo clínico, disponibles para retiro en clínica o consulta directa.',
        cta_label: 'Consultar disponibilidad',
        cta_href: '#contacto',
      },
    },
    {
      section_key: 'booking_banner',
      title: 'Banner y Configuración de Agenda',
      description: 'Llamado destacado al calendario de disponibilidad y parámetros opcionales del calendario.',
      display_order: 6,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'eyebrow', label: 'Etiqueta superior', type: 'text', required: false },
        { key: 'title', label: 'Título del banner', type: 'text', required: true },
        { key: 'description', label: 'Descripción breve', type: 'textarea', required: true },
        { key: 'cta_label', label: 'Texto del botón', type: 'text', required: true },
        { key: 'cta_href', label: 'Enlace del botón', type: 'text', required: false },
        { key: 'image_url', label: 'Fotografía del banner', type: 'image', required: false },
        { key: 'image_alt', label: 'Texto alternativo', type: 'text', required: false },
        { key: 'slot_duration_minutes', label: 'Duración base de bloques (min)', type: 'number', required: false },
      ],
      content: {
        eyebrow: 'Agenda en línea',
        title: 'Acompañamos cada etapa de su salud',
        description:
          'Revisa nuestros horarios disponibles en tiempo real, elige el servicio que necesitas y reserva tu hora en pocos pasos.',
        cta_label: 'Ver calendario disponible',
        cta_href: '/agendar/',
        image_url: '',
        image_alt: 'Tutor sonriendo junto a su perro golden retriever en Clínica Brisa',
        slot_duration_minutes: 30,
      },
    },
    {
      section_key: 'testimonials',
      title: 'Testimonios',
      description: 'Reseñas verificadas de clientes y familias atendidas.',
      display_order: 7,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'eyebrow', label: 'Etiqueta superior', type: 'text', required: false },
        { key: 'title', label: 'Título de sección', type: 'text', required: true },
        {
          key: 'items',
          label: 'Testimonios',
          type: 'repeater',
          required: true,
          fields: [
            { key: 'quote', label: 'Cita', type: 'textarea', required: true },
            { key: 'author', label: 'Nombre', type: 'text', required: true },
            { key: 'role', label: 'Contexto (ej. Tutora de Luna)', type: 'text', required: false },
            { key: 'rating', label: 'Estrellas (1 a 5)', type: 'number', required: false },
          ],
        },
      ],
      content: {
        eyebrow: 'Familias felices',
        title: 'Lo que dicen quienes confían en nosotros',
        items: [
          {
            quote:
              'El equipo es increíblemente cariñoso y claro al explicar cada paso. Trataron a mi perro con tanta paciencia que ahora entra feliz a su control.',
            author: 'Camila R.',
            role: 'Tutora de Milo',
            rating: 5,
          },
          {
            quote:
              'Pude revisar la disponibilidad en línea y agendar la vacunación de mi gatita el mismo día. Las salas son luminosas, limpias y muy tranquilas.',
            author: 'Andrés M.',
            role: 'Tutor de Nube',
            rating: 5,
          },
          {
            quote:
              'Nos acompañaron en toda la recuperación dental con seguimiento por WhatsApp. Se nota la vocación y el cuidado en cada detalle.',
            author: 'Valentina S.',
            role: 'Tutora de Rocco',
            rating: 5,
          },
        ],
      },
    },
    {
      section_key: 'contact',
      title: 'Contacto y Horarios',
      description: 'Dirección, teléfono, WhatsApp, correo, horarios de atención y redes sociales.',
      display_order: 8,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        { key: 'title', label: 'Título del bloque', type: 'text', required: true },
        { key: 'description', label: 'Descripción breve', type: 'textarea', required: false },
        { key: 'address', label: 'Dirección', type: 'text', required: false },
        { key: 'phone', label: 'Teléfono visible', type: 'phone', required: false },
        { key: 'whatsapp_number', label: 'WhatsApp (solo dígitos con código país)', type: 'text', required: false },
        { key: 'email', label: 'Correo de contacto', type: 'email', required: false },
        {
          key: 'hours',
          label: 'Horarios de atención',
          type: 'repeater',
          required: false,
          fields: [
            { key: 'days', label: 'Días', type: 'text', required: true },
            { key: 'schedule', label: 'Horario', type: 'text', required: true },
          ],
        },
        {
          key: 'social_links',
          label: 'Redes sociales',
          type: 'repeater',
          required: false,
          fields: [
            { key: 'platform', label: 'Red (instagram, facebook, whatsapp, youtube)', type: 'text', required: false },
            { key: 'label', label: 'Nombre visible', type: 'text', required: true },
            { key: 'url', label: 'URL https://', type: 'url', required: true },
          ],
        },
      ],
      content: {
        title: 'Estamos aquí para ayudarte',
        description:
          'Tu aliado cercano en salud preventiva, bienestar y atención veterinaria sin estrés.',
        address: 'Av. Providencia 1840, Local 4, Santiago',
        phone: '+56 9 8420 1930',
        whatsapp_number: '56984201930',
        email: 'hola@clinicabrisa.cl',
        hours: [
          { days: 'Lunes a Viernes', schedule: '09:00 – 19:00' },
          { days: 'Sábados', schedule: '09:30 – 15:00' },
          { days: 'Domingos', schedule: 'Cerrado' },
        ],
        social_links: [
          { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com' },
          { platform: 'facebook', label: 'Facebook', url: 'https://facebook.com' },
        ],
      },
    },
  ],
  settings: {
    template_id: 'services/meadow',
    schema_version: 1,
    schema: [
      {
        key: 'theme_preset',
        label: 'Estilo de color',
        type: 'select',
        group: 'apariencia',
        default: 'meadow-light',
        options: [
          { value: 'meadow-light', label: 'Teal Mineral & Coral (Claro)' },
          { value: 'meadow-dark', label: 'Petróleo Nocturno & Menta (Oscuro)' },
        ],
      },
      {
        key: 'primary_color',
        label: 'Color primario estructural',
        type: 'color',
        group: 'apariencia',
        default: '#0F766E',
        help_text: 'Usado en formas orgánicas, encabezados destacados, banner CTA y estados activos.',
      },
      {
        key: 'accent_color',
        label: 'Color de acento (CTAs)',
        type: 'color',
        group: 'apariencia',
        default: '#C95222',
        help_text: 'Reservado para botones principales de agendamiento y acciones de conversión.',
      },
      {
        key: 'show_theme_toggle',
        label: 'Mostrar selector Claro / Oscuro',
        type: 'boolean',
        group: 'apariencia',
        default: true,
      },
      {
        key: 'enable_organic_shapes',
        label: 'Mostrar formas orgánicas decorativas',
        type: 'boolean',
        group: 'apariencia',
        default: true,
      },
      {
        key: 'show_booking',
        label: 'Mostrar agenda de reservas en línea',
        type: 'boolean',
        group: 'funcionalidades',
        default: true,
        help_text: 'Activa o desactiva la página /agendar y los accesos de reserva cuando el módulo de calendario esté disponible.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        type: 'image',
        group: 'marca',
        help_text: 'URL https:// de un ícono PNG/SVG/ICO. Si se omite, se usa el favicon de la plantilla.',
      },
      ...createSeoSettingsSchema(MEADOW_SEO_DEFAULTS),
    ],
    values: {
      theme_preset: 'meadow-light',
      primary_color: '#0F766E',
      accent_color: '#C95222',
      show_theme_toggle: true,
      enable_organic_shapes: true,
      show_booking: true,
      ...createSeoSettingsValues(MEADOW_SEO_DEFAULTS),
    },
  },
};

export default blueprint;
