# DESIGN.md — `@kropy/site-base` (`templates/base`)

Sistema de diseño y dirección visual oficial de la plantilla multi-tenant base de Kropy.

---

## 1. Dirección Visual y Personalidad

- **Propósito y rubro:** Plantilla corporativa y de servicios multipropósito para pymes, estudios, clínicas, consultoras y negocios locales que requieren una presencia clara, confiable y modular (inicio, sobre nosotros, catálogo de servicios/productos, galería, blog y contacto).
- **Personalidad:** Limpia, estructurada, accesible y adaptable por marca sin perder orden visual. Prioriza claridad de oferta, escaneabilidad y velocidad de carga (0 KB de JS cliente por defecto) sobre ornamentos excesivos.
- **Arquitectura de estilos:** Consumen directamente `packages/ui-blocks/src/styles/tokens.css` vía `BaseLayout.astro` (atributo `data-theme` en `<html>`), complementado únicamente por los estilos locales de `SiteHeader.astro` y `SiteFooter.astro`.

---

## 2. Sistema Tipográfico

Basado en escala estándar (`1rem = 16px`, `line-height: 1.6` en `html`):

- **Cuerpo / UI (`--kropy-font-sans`):** `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (cero carga externa de fuentes para máximo rendimiento LCP/FCP).
- **Encabezados (`--kropy-font-heading`):**
  - En `default` y `minimal`: hereda `--kropy-font-sans` (`line-height: 1.2`).
  - En `editorial`: `Georgia, 'Times New Roman', serif`.
- **Escala verificada en `@kropy/ui-blocks` y header/footer:**
  - Eyebrow de sección (`.kropy-section__eyebrow`): `0.8125rem` (`13px`), `font-weight: 600`, `letter-spacing: 0.08em`, `uppercase`, color `--kropy-color-primary`.
  - Título de sección (`.kropy-section__title`): `clamp(1.625rem, 3.2vw, 2.375rem)`.
  - Subtítulo de sección (`.kropy-section__subtitle`): `1.0625rem`, color `--kropy-color-text-muted`.
  - Marca en header (`.site-header__brand`): `1.125rem`, `font-weight: 700`.
  - Enlaces de navegación (`.site-header__link`): `0.9375rem`, `font-weight: 500`.
  - Botones (`.kropy-btn`): `0.95rem`, `font-weight: 600`.
  - Copy de footer (`.site-footer__copy`): `0.875rem`.

---

## 3. Paleta, Tokens CSS y Personalización Dinámica (`site_settings` / `SITE_THEME`)

### Presets soportados (`data-theme` en `<html>`)
Validados en `src/lib/ikeda.ts` (`VALID_THEMES`): `default`, `editorial`, `minimal`.

| Token CSS | `default` | `editorial` | `minimal` |
| --- | --- | --- | --- |
| `--kropy-color-bg` | `#ffffff` | `#faf8f5` | `#ffffff` |
| `--kropy-color-surface` | `#f8fafc` | `#f3efe8` | `#fafafa` |
| `--kropy-color-surface-alt` | `#f1f5f9` | `#e8e1d5` | `#f4f4f5` |
| `--kropy-color-border` | `#e2e8f0` | `#dcd3c4` | `#e4e4e7` |
| `--kropy-color-text` | `#0f172a` | `#1c1917` | `#18181b` |
| `--kropy-color-text-muted` | `#475569` | `#57534e` | `#52525b` |
| `--kropy-color-primary` | `#0f766e` | `#7c2d12` | `#18181b` |
| `--kropy-color-primary-hover` | `#115e59` | `#9a3412` | `#27272a` |
| `--kropy-color-primary-contrast` | `#ffffff` | `#faf8f5` | `#ffffff` |
| `--kropy-color-accent` | `#0ea5e9` | `#b45309` | `#0f766e` |

### Tokens estructurales y de superficie
- **Radios:** `--kropy-radius-sm` (`0.375rem` / `0.125rem` editorial / `0.25rem` minimal), `--kropy-radius-md` (`0.75rem` / `0.25rem` / `0.5rem`), `--kropy-radius-lg` (`1.25rem` / `0.5rem` / `0.75rem`), `--kropy-radius-pill` (`9999px`).
- **Sombras:** `--kropy-shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06)`, `--kropy-shadow-md: 0 8px 24px rgba(15, 23, 42, 0.08)`.
- **Layout:** `--kropy-container-max: 72rem`, `--kropy-space-section: clamp(3rem, 6vw, 5.5rem)`, `--kropy-space-gutter: clamp(1rem, 4vw, 2rem)`.
- **Alertas/Warning:** `--kropy-color-warning-bg: #fffbeb`, `--kropy-color-warning-border: #fcd34d`, `--kropy-color-warning-text: #92400e`.

### Tokens dinámicos personalizados vía `site_settings` / `SITE_THEME` (NO romper en rediseños)
Precedencia implementada en `src/lib/ikeda.ts` (`buildBaseDesign`): `site_settings.values` (API) → env var `SITE_THEME` → defaults de `src/blueprint.ts`.

| Clave en `blueprint.settings` | Efecto en DOM / CSS | Regla de preservación |
| --- | --- | --- |
| `theme_preset` (`default` \| `editorial` \| `minimal`) | Aplica `data-theme={design.theme}` en `<html>`. | Toda regla de color/radio/fuente debe depender de `--kropy-*` para responder al cambio de preset. |
| `primary_color` (default `#0F766E`) | Inyecta `--kropy-color-primary` y `--kropy-color-primary-hover: color-mix(in srgb, <hex> 85%, black)` vía `buildSafeCssVarsRule`. | **Nunca** hardcodear colores de marca en botones, enlaces, eyebrows o bordes activos; usar siempre `--kropy-color-primary` / `--kropy-color-primary-hover`. |
| `accent_color` (default `#0EA5E9`) | Inyecta `--kropy-color-accent` vía `buildSafeCssVarsRule`. | Usar `--kropy-color-accent` en detalles secundarios/decorativos que deban reflejar el branding del tenant. |
| `favicon_url` (imagen opcional) | Sobrescribe `faviconHref` en `BaseLayout` (fallback `withBase('/favicon.svg')`). | Mantener siempre el fallback con `withBase()`. |

---

## 4. Patrones de Layout y Componentes Permitidos vs. a Evitar

### Permitidos
- Composición exclusivamente con bloques presentacionales de `@kropy/ui-blocks`: `BaseLayout`, `HeroSection`, `AboutSection`, `ServicesGrid`, `GalleryGrid`, `BlogList`, `BlogPostView`, `ContactSection`, `NotFoundView`, `ServiceUnavailable`.
- Header sticky (`SiteHeader.astro`, `z-index: 20`) con marca a la izquierda y navegación condicional (`.site-header__list`) derivada únicamente de módulos/secciones con datos.
- Alternancia de secciones `.kropy-section` y `.kropy-section--alt` dentro de `.kropy-container` (`72rem` máx.).
- Enlaces internos y rutas multipágina opcionales (`/blog/[...slug].astro`, `/galeria/[...slug].astro`) siempre envueltos con `withBase()`.

### A Evitar
- Romper la neutralidad multi-rubro con estilos demasiado nicho (ej. tipografías manuscritas, paletas rígidas que ignoren `--kropy-color-primary`).
- Agregar JavaScript cliente para interacciones que puedan resolverse con HTML/CSS nativo.
- Mostrar secciones vacías, placeholders *"Próximamente"* o enlaces a `/blog` o `/galeria` cuando el módulo devuelva `403 MODULE_DISABLED` o esté vacío.
- Crear estilos inline hardcodeados o clases prefijadas de otros proyectos (`.an-*`, `.ed-*`).

---

## 5. Estados Interactivos, Fallbacks y Viewports Críticos

- **Estados interactivos:**
  - Botones `.kropy-btn--primary` / `.kropy-btn--secondary` con transición suave (`0.15s ease`) en hover, y estado `:active` / `:disabled` cuando existan controles interactivos.
  - Foco visible global: `a:focus-visible, button:focus-visible { outline: 2px solid var(--kropy-color-primary); outline-offset: 2px; }`.
  - Respetar `@media (prefers-reduced-motion: reduce)` en cualquier animación o `scroll-behavior` que se agregue.
- **Fallbacks de contenido y medios:**
  - Si `hero.content.image_url` o `about.content.image_url` viene vacío, el layout debe fluir sin contenedores rotos ni huecos vacíos.
  - Todas las imágenes remotas llevan `referrerpolicy="no-referrer"` y URLs validadas por `sanitizeSafeUrl`.
  - En estado `suspended === true`, `BaseLayout` omite `customCss`, header, footer y contenido, renderizando únicamente `<ServiceUnavailable />` con `noindex, nofollow`.
- **Viewports críticos:**
  - `375px`: `SiteHeader` envuelve limpiamente (`flex-wrap: wrap`), botones CTA accesibles sin desborde horizontal (`overflow-x: clip` en `body`).
  - `768px`: grillas de `ServicesGrid`, `GalleryGrid` y `BlogList` equilibradas sin tarjetas huérfanas desproporcionadas.
  - `1280px` / `1440px`: contenido contenido en `72rem` (`1152px`) con márgenes laterales simétricos (`--kropy-space-gutter`).
