import type {
  BlogArticleDetail,
  BlogArticleSummary,
  GallerySummary,
  SiteSectionsMap,
} from '@kropy/astro-kit';
import { withBase } from './base';

/**
 * Realistic graduate/professional demo dataset used ONLY when no build credentials
 * are configured (local dev & CI preview).
 */
export const DEMO_PORTFOLIO_SECTIONS: SiteSectionsMap = {
  hero: {
    id: 'demo-p-hero',
    section_key: 'hero',
    title: 'Camila Rojas',
    description: 'Ingeniera de Software recién egresada enfocada en web y sistemas cloud.',
    display_order: 1,
    published_at: '2026-01-10T00:00:00Z',
    content: {
      name: 'Camila Rojas',
      role: 'Ingeniera de Software Jr. · Full-Stack & Cloud',
      headline: 'Diseño y construyo productos web claros, rápidos y mantenibles.',
      summary:
        'Recién egresada de Ingeniería Civil en Informática con experiencia en prácticas profesionales, arquitectura TypeScript y despliegue en Cloudflare Workers.',
      avatarUrl: withBase('/images/avatar-camila.jpg'),
      location: 'Santiago, Chile · Remoto / Híbrido',
      availableForWork: true,
      availabilityLabel: 'Disponible para trabajar',
      cvUrl: 'https://example.com/cv-camila-rojas.pdf',
      primaryCtaLabel: 'Conversemos',
      primaryCtaHref: '#contacto',
    },
  },
  about: {
    id: 'demo-p-about',
    section_key: 'about',
    title: 'Sobre mí',
    description: null,
    display_order: 2,
    published_at: '2026-01-10T00:00:00Z',
    content: {
      title: 'Sobre mí',
      bodyHtml:
        '<p>Me especializo en convertir requerimientos complejos en interfaces accesibles y APIs confiables. Durante mi formación lideré proyectos universitarios y completé mi práctica profesional construyendo herramientas internas con foco en rendimiento y calidad de código.</p>',
      highlights: [
        'Titulada con Distinción Máxima en Ingeniería Civil en Informática (2025)',
        'Ayudante de cátedra de Estructuras de Datos y Desarrollo Web',
        'Foco en accesibilidad, testing automatizado y buenas prácticas de seguridad',
      ],
      socialLinks: [
        { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/camila-rojas-dev' },
        { platform: 'github', label: 'GitHub', url: 'https://github.com/camila-rojas-dev' },
      ],
    },
  },
  projects: {
    id: 'demo-p-projects',
    section_key: 'projects',
    title: 'Proyectos Destacados',
    description: 'Selección de proyectos académicos, personales y de práctica profesional.',
    display_order: 3,
    published_at: '2026-01-10T00:00:00Z',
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
          imageUrl: withBase('/images/project-transito.jpg'),
          tags: ['TypeScript', 'Astro', 'Cloudflare Workers', 'SQL'],
          demoUrl: 'https://example.com/demo-transito',
          repoUrl: 'https://github.com/camila-rojas-dev/monitor-transito',
          featured: true,
        },
        {
          title: 'Gestor de Prácticas Universitarias',
          summary:
            'Portal multi-rol para coordinar postulaciones, evaluaciones y seguimiento de estudiantes en práctica profesional.',
          role: 'Frontend & Testing',
          period: '2025',
          imageUrl: withBase('/images/project-practicas.jpg'),
          tags: ['TypeScript', 'Vitest', 'REST API', 'Accesibilidad'],
          repoUrl: 'https://github.com/camila-rojas-dev/gestor-practicas',
          featured: false,
        },
        {
          title: 'CLI de Auditoría de Accesibilidad',
          summary:
            'Herramienta de línea de comandos para detectar problemas de contraste, encabezados y atributos ARIA en pipelines CI.',
          role: 'Autora',
          period: '2024',
          tags: ['Node.js', 'CLI', 'GitHub Actions'],
          repoUrl: 'https://github.com/camila-rojas-dev/a11y-cli',
          featured: false,
        },
      ],
    },
  },
  experience: {
    id: 'demo-p-experience',
    section_key: 'experience',
    title: 'Experiencia y Formación',
    description: null,
    display_order: 4,
    published_at: '2026-01-10T00:00:00Z',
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
          summary: 'Despliegue edge, caching HTTP, seguridad web y Core Web Vitals.',
          type: 'certification',
        },
      ],
    },
  },
  skills: {
    id: 'demo-p-skills',
    section_key: 'skills',
    title: 'Habilidades',
    description: null,
    display_order: 5,
    published_at: '2026-01-10T00:00:00Z',
    content: {
      title: 'Habilidades',
      groups: [
        { category: 'Lenguajes', items: ['TypeScript', 'JavaScript', 'SQL', 'HTML5', 'CSS3'] },
        { category: 'Frontend & Web', items: ['Astro', 'React', 'Accesibilidad (WCAG)', 'SEO Técnico'] },
        { category: 'Backend & Cloud', items: ['Node.js', 'REST APIs', 'Cloudflare Workers', 'PostgreSQL'] },
        { category: 'Calidad & Flujo', items: ['Vitest', 'Git', 'GitHub Actions', 'pnpm'] },
      ],
    },
  },
  contact: {
    id: 'demo-p-contact',
    section_key: 'contact',
    title: 'Contacto',
    description: null,
    display_order: 6,
    published_at: '2026-01-10T00:00:00Z',
    content: {
      title: 'Hablemos',
      subtitle:
        'Abierta a oportunidades laborales junior, prácticas extendidas y colaboraciones en proyectos web.',
      email: 'camila.rojas@example.com',
      phone: '+56 9 0000 0000',
      linkedinUrl: 'https://linkedin.com/in/camila-rojas-dev',
      githubUrl: 'https://github.com/camila-rojas-dev',
      location: 'Santiago, Chile',
    },
  },
};

export const DEMO_PORTFOLIO_ARTICLES: BlogArticleDetail[] = [
  {
    id: 'demo-p-article-1',
    slug: 'notas-de-mi-memoria-edge-web',
    title: 'Notas de mi memoria: sitios multi-tenant rápidos en el Edge',
    excerpt:
      'Lecciones aprendidas al diseñar plantillas estáticas desacopladas con cero JavaScript innecesario.',
    cover_image_url: withBase('/images/blog-edge.jpg'),
    published_at: '2026-01-20T10:00:00Z',
    author_name: 'Camila Rojas',
    reading_time_minutes: 3,
    category_name: 'Ingeniería',
    tags: ['astro', 'cloudflare', 'arquitectura'],
    content_html:
      '<p>Durante mi memoria de título exploré cómo mantener un único monorepo de plantillas capaz de desplegar decenas de sitios independientes con tiempos de carga cercanos a cero.</p><p>La clave estuvo en separar estrictamente la capa de datos sin estado global de los componentes visuales basados en tokens CSS.</p>',
    seo: {
      meta_title: 'Notas de mi memoria: sitios multi-tenant rápidos en el Edge',
      meta_description: 'Lecciones aprendidas diseñando arquitecturas web estáticas multi-tenant.',
      noindex: false,
    },
  },
];

export const DEMO_PORTFOLIO_ARTICLE_SUMMARIES: BlogArticleSummary[] =
  DEMO_PORTFOLIO_ARTICLES.map(({ content_html: _html, seo: _seo, ...summary }) => summary);

export const DEMO_PORTFOLIO_GALLERIES: GallerySummary[] = [];
