/**
 * Central manifest of commercial template demos hosted under
 * https://kropy-templates.ikedadev.com (Cloudflare Worker: kropy-templates).
 *
 * Adding a new demo is a single entry in this array.
 */
export const DEMOS_ORIGIN = 'https://kropy-templates.ikedadev.com';

export const DEMOS = [
  {
    id: 'site-base',
    name: 'Sitio Corporativo Base',
    description:
      'Plantilla estándar multi-sección para negocios y servicios con catálogo, blog y contacto.',
    category: 'Corporativo',
    packageName: '@kropy/site-base',
    packageDir: 'templates/base',
    routePath: '/templates/base/',
    theme: 'default',
    envPrefix: 'DEMO_BASE',
  },
  {
    id: 'portfolio-minimal-light',
    name: 'Portafolio Minimal — Light',
    description:
      'Portafolio limpio y sobrio pensado para egresados y profesionales, optimizado para lectura rápida.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-minimal',
    packageDir: 'templates/portfolios/minimal',
    routePath: '/templates/portfolio/minimal/',
    theme: 'minimal-light',
    envPrefix: 'DEMO_PORTFOLIO_MINIMAL',
  },
  {
    id: 'portfolio-minimal-dark',
    name: 'Portafolio Minimal — Dark',
    description:
      'Variante oscura de alto contraste con estética tech e ingeniería sobre la misma estructura modular.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-minimal',
    packageDir: 'templates/portfolios/minimal',
    routePath: '/templates/portfolio/minimal-dark/',
    theme: 'minimal-dark',
    envPrefix: 'DEMO_PORTFOLIO_MINIMAL_DARK',
  },
  {
    id: 'portfolio-minimal-classic',
    name: 'Portafolio Minimal — Classic',
    description:
      'Variante editorial cálida con tipografía serif estilo CV moderno y presentación elegante.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-minimal',
    packageDir: 'templates/portfolios/minimal',
    routePath: '/templates/portfolio/minimal-classic/',
    theme: 'minimal-classic',
    envPrefix: 'DEMO_PORTFOLIO_MINIMAL_CLASSIC',
  },
  {
    id: 'portfolio-darkroom',
    name: 'Portafolio Darkroom — Obsidiana & Cobre',
    description:
      'Landing cinematográfica de alto contraste con hero full-bleed, abanico fotográfico de 4 tarjetas y catálogo indexado para fotografía y formación visual.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-darkroom',
    packageDir: 'templates/portfolios/darkroom',
    routePath: '/templates/portfolio/darkroom/',
    theme: 'darkroom-dark',
    envPrefix: 'DEMO_PORTFOLIO_DARKROOM',
  },
  {
    id: 'portfolio-darkroom-light',
    name: 'Portafolio Darkroom — Galería Papel Cálido',
    description:
      'Variante luminosa en papel cálido y cobre quemado sobre la misma estructura cinematográfica y catálogo indexado.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-darkroom',
    packageDir: 'templates/portfolios/darkroom',
    routePath: '/templates/portfolio/darkroom-light/',
    theme: 'darkroom-light',
    envPrefix: 'DEMO_PORTFOLIO_DARKROOM_LIGHT',
  },
  {
    id: 'portfolio-terracotta',
    name: 'Portafolio Terracotta — Cálido',
    description:
      'Portafolio ilustrado y táctil en papel crema, terracota y marco espresso, ideal para diseñadores, ilustradores y estudios creativos.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-terracotta',
    packageDir: 'templates/portfolios/terracotta',
    routePath: '/templates/portfolio/terracotta/',
    theme: 'terracotta-warm',
    envPrefix: 'DEMO_PORTFOLIO_TERRACOTTA',
  },
  {
    id: 'portfolio-terracotta-espresso',
    name: 'Portafolio Terracotta — Estudio Nocturno',
    description:
      'Variante oscura en espresso tostado y mandarina cálida sobre la misma estructura editorial y táctil.',
    category: 'Portafolios',
    packageName: '@kropy/tpl-portfolio-terracotta',
    packageDir: 'templates/portfolios/terracotta',
    routePath: '/templates/portfolio/terracotta-espresso/',
    theme: 'terracotta-espresso',
    envPrefix: 'DEMO_PORTFOLIO_TERRACOTTA_ESPRESSO',
  },
  {
    id: 'services-meadow',
    name: 'Servicios Meadow — Teal Mineral & Coral',
    description:
      'Plantilla luminosa y orgánica para clínicas, veterinarias y negocios de servicios con catálogo, galería, blog y calendario de disponibilidad.',
    category: 'Servicios',
    packageName: '@kropy/tpl-services-meadow',
    packageDir: 'templates/services/meadow',
    routePath: '/templates/services/meadow/',
    theme: 'meadow-light',
    envPrefix: 'DEMO_SERVICES_MEADOW',
  },
  {
    id: 'services-meadow-dark',
    name: 'Servicios Meadow — Petróleo Nocturno',
    description:
      'Variante oscura de alto contraste en azul petróleo y menta luminosa sobre la misma estructura de servicios y agenda.',
    category: 'Servicios',
    packageName: '@kropy/tpl-services-meadow',
    packageDir: 'templates/services/meadow',
    routePath: '/templates/services/meadow-dark/',
    theme: 'meadow-dark',
    envPrefix: 'DEMO_SERVICES_MEADOW_DARK',
  },
];
