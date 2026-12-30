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
  id: 'portfolio-minimal',
  tier: 'template',
  package_name: '@kropy/tpl-portfolio-minimal',
  worker_name_default: 'kropy-tpl-portfolio-minimal',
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
    supported: ['sections', 'blog', 'gallery'],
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
    default: 'minimal-light',
    available: ['minimal-light', 'minimal-dark', 'minimal-classic'],
    supports_color_mode_toggle: true,
  },
};

export const MINIMAL_SEO_DEFAULTS: GlobalSeoDefaults = {
  siteName: 'Camila Rojas',
  defaultTitle: 'Camila Rojas — Ingeniera de Producto & Frontend',
  defaultDescription:
    'Portafolio de Camila Rojas, ingeniera en informática especializada en interfaces web, sistemas de diseño, TypeScript y arquitectura edge.',
};

/**
 * Single source of truth for `@kropy/tpl-portfolio-minimal` dynamic `site_sections`.
 *
 * Conforms strictly to `content-api` constraints:
 * - Max repeater nesting depth = 1 (comma-separated `text` for short tag/skill lists)
 * - `type: "text"` for anchor / `mailto:` links (`primaryCtaHref`)
 * - `""` or valid `https://` URLs for `image` and `url` fields (local `/images/...` overrides live in `src/lib/demo-data.ts`)
 */
export const blueprint: SiteSectionBlueprint = {
  schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION,
  template: 'portfolio-minimal',
  sections: [
    {
      section_key: 'hero',
      title: 'Camila Rojas',
      description: 'Ingeniera de producto y sistemas web enfocada en interfaces editoriales y arquitectura edge.',
      display_order: 1,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'name',
          label: 'Nombre completo',
          type: 'text',
          required: true,
          placeholder: 'Camila Rojas',
        },
        {
          key: 'role',
          label: 'Cargo o especialidad',
          type: 'text',
          required: false,
          placeholder: 'Ingeniera de Software Jr. · Full-Stack & Cloud',
        },
        {
          key: 'headline',
          label: 'Titular principal',
          type: 'text',
          required: true,
          placeholder: 'Diseño y construyo productos web claros, rápidos y mantenibles.',
        },
        {
          key: 'summary',
          label: 'Resumen profesional',
          type: 'textarea',
          required: false,
        },
        {
          key: 'avatar_url',
          label: 'Foto de perfil',
          type: 'image',
          required: false,
          help_text: 'Sube tu foto o usa una URL https:// válida.',
        },
        {
          key: 'location',
          label: 'Ubicación / modalidad',
          type: 'text',
          required: false,
          placeholder: 'Santiago, Chile · Remoto / Híbrido',
        },
        {
          key: 'available_for_work',
          label: 'Disponible para trabajar',
          type: 'boolean',
          required: false,
        },
        {
          key: 'availability_label',
          label: 'Texto de disponibilidad',
          type: 'text',
          required: false,
          placeholder: 'Disponible para trabajar',
        },
        {
          key: 'cv_url',
          label: 'Enlace a CV (PDF)',
          type: 'url',
          required: false,
          placeholder: 'https://...',
        },
        {
          key: 'primary_cta_label',
          label: 'Texto botón principal',
          type: 'text',
          required: false,
          placeholder: 'Conversemos',
        },
        {
          key: 'primary_cta_href',
          label: 'Enlace botón principal',
          type: 'text',
          required: false,
          placeholder: '#contacto o https://...',
          help_text: 'Acepta anclas internas (#contacto), mailto: o URLs https://.',
        },
      ],
      content: {
        name: 'Camila Rojas',
        role: 'Ingeniera de Producto · Frontend & Edge Cloud',
        headline: 'Diseño y construyo productos web claros, rápidos y duraderos.',
        summary:
          'Ingeniera en Informática especializada en sistemas de diseño, arquitectura TypeScript y plataformas distribuidas sobre Cloudflare Workers.',
        avatar_url: '',
        location: 'Santiago, Chile · Remoto / Híbrido',
        available_for_work: true,
        availability_label: 'Disponible para nuevos proyectos',
        cv_url: 'https://example.com/cv-camila-rojas.pdf',
        primary_cta_label: 'Conversemos',
        primary_cta_href: '#contacto',
      },
    },
    {
      section_key: 'about',
      title: 'Sobre mí',
      description: null,
      display_order: 2,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la sección',
          type: 'text',
          required: true,
          placeholder: 'Sobre mí',
        },
        {
          key: 'body_html',
          label: 'Biografía',
          type: 'richtext',
          required: true,
        },
        {
          key: 'highlights',
          label: 'Logros y puntos destacados',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'text',
              label: 'Logro o destacado',
              type: 'text',
              required: true,
            },
          ],
        },
        {
          key: 'social_links',
          label: 'Enlaces profesionales',
          type: 'repeater',
          required: false,
          fields: [
            {
              key: 'platform',
              label: 'Plataforma',
              type: 'text',
              required: false,
              placeholder: 'linkedin, github, portfolio',
            },
            {
              key: 'label',
              label: 'Etiqueta visible',
              type: 'text',
              required: true,
              placeholder: 'LinkedIn',
            },
            {
              key: 'url',
              label: 'URL del perfil',
              type: 'url',
              required: true,
              placeholder: 'https://linkedin.com/in/...',
            },
          ],
        },
      ],
      content: {
        title: 'Sobre mí',
        body_html:
          '<p>Convierto requerimientos complejos en <strong>interfaces accesibles</strong> y APIs resilientes. Me interesa el punto exacto donde la ingeniería de rendimiento se encuentra con un criterio editorial limpio y sostenible en el tiempo.</p><p>Durante mi formación lideré proyectos universitarios y completé mi práctica profesional construyendo herramientas internas enfocadas en velocidad de carga, tipado estricto y pruebas automatizadas.</p>',
        highlights: [
          { text: 'Titulada con Distinción Máxima en Ingeniería Civil en Informática (2025)' },
          { text: 'Ayudante de cátedra de Estructuras de Datos y Desarrollo Web' },
          { text: 'Foco en accesibilidad WCAG, testing automatizado y arquitectura edge' },
        ],
        social_links: [
          { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/camila-rojas-dev' },
          { platform: 'github', label: 'GitHub', url: 'https://github.com/camila-rojas-dev' },
        ],
      },
    },
    {
      section_key: 'projects',
      title: 'Proyectos Destacados',
      description: 'Selección de proyectos académicos, personales y de práctica profesional.',
      display_order: 3,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la sección',
          type: 'text',
          required: true,
          placeholder: 'Proyectos Destacados',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          type: 'textarea',
          required: false,
        },
        {
          key: 'items',
          label: 'Proyectos',
          type: 'repeater',
          required: true,
          fields: [
            {
              key: 'title',
              label: 'Nombre del proyecto',
              type: 'text',
              required: true,
            },
            {
              key: 'summary',
              label: 'Resumen',
              type: 'textarea',
              required: false,
            },
            {
              key: 'role',
              label: 'Rol',
              type: 'text',
              required: false,
              placeholder: 'Full-Stack Developer',
            },
            {
              key: 'period',
              label: 'Año o período',
              type: 'text',
              required: false,
              placeholder: '2025',
            },
            {
              key: 'image_url',
              label: 'Imagen de portada',
              type: 'image',
              required: false,
            },
            {
              key: 'tags',
              label: 'Tecnologías (separadas por coma)',
              type: 'text',
              required: false,
              placeholder: 'TypeScript, Astro, Cloudflare Workers',
              help_text: 'Separa cada tecnología con una coma.',
            },
            {
              key: 'demo_url',
              label: 'URL de demo',
              type: 'url',
              required: false,
              placeholder: 'https://...',
            },
            {
              key: 'repo_url',
              label: 'URL del repositorio',
              type: 'url',
              required: false,
              placeholder: 'https://github.com/...',
            },
            {
              key: 'featured',
              label: 'Destacado',
              type: 'boolean',
              required: false,
            },
          ],
        },
      ],
      content: {
        title: 'Proyectos Destacados',
        subtitle: 'Trabajo reciente enfocado en arquitectura limpia, rendimiento y experiencia de usuario.',
        items: [
          {
            title: 'Monitor de Tránsito Urbano',
            summary:
              'Aplicación web de visualización de tiempos de espera en transporte público con actualizaciones incrementales y diseño mobile-first.',
            role: 'Full-Stack Developer',
            period: '2025',
            image_url: '',
            tags: 'TypeScript, Astro, Cloudflare Workers, SQL',
            demo_url: 'https://example.com/demo-transito',
            repo_url: 'https://github.com/camila-rojas-dev/monitor-transito',
            featured: true,
          },
          {
            title: 'Gestor de Prácticas Universitarias',
            summary:
              'Portal multi-rol para coordinar postulaciones, evaluaciones y seguimiento de estudiantes en práctica profesional.',
            role: 'Frontend & Testing',
            period: '2025',
            image_url: '',
            tags: 'TypeScript, Vitest, REST API, Accesibilidad',
            demo_url: '',
            repo_url: 'https://github.com/camila-rojas-dev/gestor-practicas',
            featured: false,
          },
          {
            title: 'CLI de Auditoría de Accesibilidad',
            summary:
              'Herramienta de línea de comandos para detectar problemas de contraste, encabezados y atributos ARIA en pipelines CI.',
            role: 'Autora',
            period: '2024',
            image_url: '',
            tags: 'Node.js, CLI, GitHub Actions',
            demo_url: '',
            repo_url: 'https://github.com/camila-rojas-dev/a11y-cli',
            featured: false,
          },
        ],
      },
    },
    {
      section_key: 'experience',
      title: 'Experiencia y Formación',
      description: null,
      display_order: 4,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la sección',
          type: 'text',
          required: true,
          placeholder: 'Experiencia y Formación',
        },
        {
          key: 'items',
          label: 'Trayectoria',
          type: 'repeater',
          required: true,
          fields: [
            {
              key: 'role',
              label: 'Cargo o título',
              type: 'text',
              required: true,
            },
            {
              key: 'organization',
              label: 'Empresa o institución',
              type: 'text',
              required: true,
            },
            {
              key: 'period',
              label: 'Período',
              type: 'text',
              required: true,
              placeholder: '2021 – 2025',
            },
            {
              key: 'location',
              label: 'Ubicación',
              type: 'text',
              required: false,
              placeholder: 'Santiago, Chile',
            },
            {
              key: 'summary',
              label: 'Descripción',
              type: 'textarea',
              required: false,
            },
            {
              key: 'type',
              label: 'Tipo (work, education, certification)',
              type: 'text',
              required: false,
              placeholder: 'work',
              help_text: 'Valores admitidos: work, education o certification.',
            },
          ],
        },
      ],
      content: {
        title: 'Experiencia y Formación',
        items: [
          {
            role: 'Desarrolladora Software (Práctica Profesional)',
            organization: 'NorteDigital SpA',
            period: 'Ago 2025 – Dic 2025',
            location: 'Santiago · Híbrido',
            summary:
              'Implementación de componentes reutilizables en TypeScript, mejora de tiempos de carga en un 35% y cobertura de pruebas unitarias con Vitest.',
            type: 'work',
          },
          {
            role: 'Ingeniería Civil en Informática',
            organization: 'Universidad Tecnológica de Chile',
            period: '2021 – 2025',
            location: 'Santiago, Chile',
            summary: 'Memoria de título enfocada en arquitecturas web estáticas multi-tenant en el edge.',
            type: 'education',
          },
          {
            role: 'Cloudflare Workers & Web Performance Fundamentals',
            organization: 'Certificación Online',
            period: '2025',
            location: '',
            summary: 'Despliegue edge, caching HTTP, seguridad web y Core Web Vitals.',
            type: 'certification',
          },
        ],
      },
    },
    {
      section_key: 'skills',
      title: 'Habilidades',
      description: null,
      display_order: 5,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la sección',
          type: 'text',
          required: true,
          placeholder: 'Habilidades',
        },
        {
          key: 'groups',
          label: 'Grupos de habilidades',
          type: 'repeater',
          required: true,
          fields: [
            {
              key: 'category',
              label: 'Categoría',
              type: 'text',
              required: true,
              placeholder: 'Lenguajes',
            },
            {
              key: 'items',
              label: 'Habilidades (separadas por coma)',
              type: 'text',
              required: true,
              placeholder: 'TypeScript, JavaScript, SQL, HTML5, CSS3',
              help_text: 'Separa cada habilidad con una coma.',
            },
          ],
        },
      ],
      content: {
        title: 'Habilidades',
        groups: [
          { category: 'Lenguajes', items: 'TypeScript, JavaScript, SQL, HTML5, CSS3' },
          { category: 'Frontend & Web', items: 'Astro, React, Accesibilidad (WCAG), SEO Técnico' },
          { category: 'Backend & Cloud', items: 'Node.js, REST APIs, Cloudflare Workers, PostgreSQL' },
          { category: 'Calidad & Flujo', items: 'Vitest, Git, GitHub Actions, pnpm' },
        ],
      },
    },
    {
      section_key: 'contact',
      title: 'Contacto',
      description: null,
      display_order: 6,
      status: 'PUBLISHED',
      is_structure_locked: true,
      fields_schema: [
        {
          key: 'title',
          label: 'Título de la sección',
          type: 'text',
          required: true,
          placeholder: 'Hablemos',
        },
        {
          key: 'subtitle',
          label: 'Subtítulo',
          type: 'textarea',
          required: false,
        },
        {
          key: 'email',
          label: 'Correo electrónico',
          type: 'email',
          required: false,
          placeholder: 'tu@correo.cl',
        },
        {
          key: 'phone',
          label: 'Teléfono',
          type: 'phone',
          required: false,
          placeholder: '+56 9 0000 0000',
        },
        {
          key: 'whatsapp_url',
          label: 'Enlace de WhatsApp',
          type: 'url',
          required: false,
          placeholder: 'https://wa.me/56900000000',
        },
        {
          key: 'linkedin_url',
          label: 'Perfil de LinkedIn',
          type: 'url',
          required: false,
          placeholder: 'https://linkedin.com/in/...',
        },
        {
          key: 'github_url',
          label: 'Perfil de GitHub',
          type: 'url',
          required: false,
          placeholder: 'https://github.com/...',
        },
        {
          key: 'location',
          label: 'Ubicación',
          type: 'text',
          required: false,
          placeholder: 'Santiago, Chile',
        },
      ],
      content: {
        title: 'Hablemos',
        subtitle:
          'Disponible para roles de ingeniería de producto, consultoría de arquitectura frontend y colaboraciones selectas.',
        email: 'camila.rojas@example.com',
        phone: '+56 9 0000 0000',
        whatsapp_url: '',
        linkedin_url: 'https://linkedin.com/in/camila-rojas-dev',
        github_url: 'https://github.com/camila-rojas-dev',
        location: 'Santiago, Chile',
      },
    },
  ],
  settings: {
    template_id: 'portfolio/minimal',
    schema_version: 1,
    schema: [
      {
        key: 'theme_preset',
        label: 'Estilo base',
        group: 'Apariencia',
        type: 'select',
        options: [
          { value: 'minimal-light', label: 'Claro' },
          { value: 'minimal-dark', label: 'Oscuro' },
          { value: 'minimal-classic', label: 'Clásico' },
        ],
        default: 'minimal-light',
      },
      {
        key: 'accent_color',
        label: 'Color de acento',
        group: 'Colores',
        type: 'color',
        default: '#1B4D3E',
        help_text: 'Color arquitectónico para enlaces activos, estado de disponibilidad y foco.',
      },
      {
        key: 'favicon_url',
        label: 'Favicon personalizado',
        group: 'Identidad',
        type: 'image',
        help_text: 'Opcional. Sube un ícono PNG/SVG o ingresa una URL https:// válida.',
      },
      {
        key: 'show_theme_toggle',
        label: 'Mostrar selector Claro / Oscuro',
        group: 'Interfaz',
        type: 'boolean',
        default: true,
        help_text: 'Si se desactiva, el sitio forzará siempre el estilo base seleccionado.',
      },
      ...createSeoSettingsSchema(MINIMAL_SEO_DEFAULTS),
    ],
    values: {
      theme_preset: 'minimal-light',
      accent_color: '#1B4D3E',
      show_theme_toggle: true,
      ...createSeoSettingsValues(MINIMAL_SEO_DEFAULTS),
    },
  },
};
