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
];
