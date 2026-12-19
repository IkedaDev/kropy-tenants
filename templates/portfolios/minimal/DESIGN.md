# DESIGN.md — `@kropy/tpl-portfolio-minimal` (`templates/portfolios/minimal`)

Sistema de diseño editorial arquitectónico (Monografía Suiza Digital) para la plantilla comercial de portafolios profesionales de Kropy.

---

## 1. Dirección Visual y Personalidad

- **Propósito y rubro:** Portafolio profesional minimalista para ingenieros de producto, diseñadores, arquitectos, consultores, investigadores y creativos independientes que priorizan credibilidad, claridad estructural y protagonismo de la obra.
- **Personalidad:** Editorial arquitectónico — retícula limpia de 12 columnas en `1120px`, aire generoso, reglas divisorias finas (`1px`), cero sombras difusas (`none`), numeración editorial discreta solo a nivel de sección (`01 —`, `02 —`, ...) y un único color de acento arquitectónico.
- **Modos y presets nativos (`theme_preset`):**
  - **`minimal-light` (Marfil Papel):** fondo `#F8F6F1`, tinta `#161513`, acento verde bosque arquitectónico `#1B4D3E`.
  - **`minimal-dark` (Carbón Profundo):** fondo `#111110`, tinta `#F2EFE9`, acento salvia mineral `#6EB5A0`.
  - **`minimal-classic` (Piedra Editorial):** fondo piedra cálida `#F4F0E8` (dark `#141210`), acento terracota tinta `#7C2D12` (dark `#D98A6C`).
  - **Bridge con `@kropy/ui-blocks`:** `src/styles/editorial.css` remapea los tokens `--kropy-*` hacia las variables editoriales (`--bg`, `--surface`, `--ink`, `--accent`, `--font-display`, `--font-sans`, radios `2px–4px`, sombras `none`) para que `/blog`, `/galeria` y `404` mantengan coherencia total.

---

## 2. Sistema Tipográfico

Escala estándar (`1rem = 16px`, `line-height: 1.68` en `body`). Fuentes cargadas desde Google Fonts de forma no bloqueante en `PortfolioLayout.astro`:

- **Display / Titulares (`--font-display`):** `'Newsreader', Georgia, 'Times New Roman', serif` (eje óptico `opsz`, pesos `400`, `500`, `italic`).
  - Hero `<h1>`: `clamp(2.75rem, 6vw, 4.75rem)`, `line-height: 1.03`, `letter-spacing: -0.03em`, `font-weight: 400`.
  - Títulos de sección (`.ed-section-title`): `clamp(2.15rem, 4.2vw, 3.25rem)`, `line-height: 1.08`, `letter-spacing: -0.025em`, `font-weight: 400`.
- **Cuerpo / UI (`--font-sans`):** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (pesos `400`, `500`, `600`; `font-feature-settings: 'cv02', 'cv03', 'cv04', 'cv11'`).
  - Prosa y resúmenes: medida confortable `54ch`–`64ch`, `line-height: 1.68`–`1.75`.
  - Botones (`.ed-btn`): `0.875rem`, `font-weight: 500`, `letter-spacing: -0.005em`.
- **Monospace / Índices y Metadatos (`--font-mono`):** `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` (pesos `400`, `500`, `font-variant-numeric: tabular-nums`).
  - Reservado estrictamente para numeración de sección (`.ed-index-label`), fechas, roles, etiquetas técnicas de proyecto y metadatos discretos.

---

## 3. Paleta, Tokens CSS y Personalización Dinámica (`site_settings` / `SITE_THEME`)

### Tokens principales (`src/styles/editorial.css`) — WCAG AA garantizado

| Token CSS | `minimal-light` | `minimal-dark` | `minimal-classic` (light / dark) |
| --- | --- | --- | --- |
| `--bg` | `#f8f6f1` | `#111110` | `#f4f0e8` / `#141210` |
| `--surface` | `#f0ede5` | `#181816` | `#eae4d8` / `#1c1916` |
| `--surface-hover` | `#e8e4da` | `#21201d` | `#e1d9ca` / `#25211d` |
| `--ink` | `#161513` | `#f2efe9` | `#1a1715` / `#f3efe8` |
| `--ink-secondary` | `#4a4741` | `#b7b3a9` | `#4d4740` / `#bab2a6` |
| `--ink-muted` | `#5f5c54` | `#938f85` | `#635c54` / `#978e82` |
| `--border-subtle` | `#e2ddd3` | `#262522` | `#dcd4c6` / `#2b2622` |
| `--border-strong` | `#c2bcb0` | `#3f3d37` | `#beb5a5` / `#463e37` |
| `--accent` | `#1b4d3e` | `#6eb5a0` | `#7c2d12` / `#d98a6c` |
| `--accent-hover` | `#133a2e` | `#8ac8b5` | `#5f210d` / `#e4a187` |
| `--accent-contrast` | `#f8f6f1` | `#111110` | `#f4f0e8` / `#141210` |
| `--accent-soft` | `rgba(27, 77, 62, 0.08)` | `rgba(110, 181, 160, 0.12)` | `rgba(124, 45, 18, 0.08)` / `rgba(217, 138, 108, 0.12)` |

### Tokens de layout y movimiento
- **Contenedor:** `--container-max: 1120px` (`.ed-container` usa `width: min(100% - clamp(2rem, 6vw, 4rem), var(--container-max))`).
- **Header:** `--header-height: 4.25rem`, fondo sólido `--bg` (sin blur artificial), borde inferior `1px solid var(--border-subtle)`, `scroll-padding-top: calc(var(--header-height) + 1.5rem)`.
- **Secciones:** `.ed-section` con `padding-block: clamp(4.25rem, 8.5vw, 7rem)` y separador superior `border-top: 1px solid var(--border-subtle)`.
- **Radios:** arquitectónicos contenidos (`2px`–`4px`). Sombras siempre `none`.
- **Motion:** `--ease-editorial: cubic-bezier(0.22, 1, 0.36, 1)`, `--duration-fast: 160ms`, `--duration-base: 240ms`, `--duration-slow: 460ms`.

### Tokens dinámicos personalizados vía `site_settings` / `SITE_THEME` (NO romper en rediseños)
Precedencia implementada en `src/lib/ikeda.ts` (`buildPortfolioDesign`): `site_settings.values` (API) → env var `SITE_THEME` → defaults de `src/blueprint.ts`.

| Clave en `blueprint.settings` | Efecto en DOM / CSS | Regla de preservación |
| --- | --- | --- |
| `theme_preset` (`minimal-light` \| `minimal-dark` \| `minimal-classic`) | Aplica `data-theme={design.theme}` y deriva `data-color-mode` (`dark` si `minimal-dark`, `light` en caso contrario) en `<html>`. | Mantener sincronizados `:root[data-color-mode='light']`, `:root[data-color-mode='dark']` y `:root[data-theme='minimal-classic']:where(...)`. |
| `accent_color` (default `#1B4D3E`) | Cuando viene configurado en `remoteSettings.values.accent_color`, inyecta vía `buildSafeCssVarsRule`: `--accent`, `--accent-hover: color-mix(in srgb, <hex> 82%, var(--ink))` y `--accent-soft: color-mix(in srgb, <hex> 11%, transparent)`. | **Nunca** reemplazar `--accent`, `--accent-hover` o `--accent-soft` por colores fijos; en modo demo/default se preservan los acentos curados por preset en `editorial.css`. |
| `favicon_url` (imagen opcional) | Sobrescribe `faviconHref` en `PortfolioLayout` (fallback `withBase('/favicon.svg')`). | Conservar `withBase('/favicon.svg')` como respaldo. |
| `show_theme_toggle` (boolean, default `true`) | Controla la visibilidad del botón Claro/Oscuro en `PortfolioHeader` y el script inline anti-FOUC (`kropy-portfolio-color-mode` en `localStorage`). | Si es `false`, forzar `defaultColorMode` sin inyectar el script de toggle. |

---

## 4. Patrones de Layout y Componentes Permitidos vs. a Evitar

### Permitidos
- Prefijo `.ed-*` para primitivas y componentes (`PortfolioHeader`, `PortfolioHero`, `PortfolioAbout`, `PortfolioProjects`, `PortfolioExperience`, `PortfolioSkills`, `PortfolioGallery`, `PortfolioContact`, `PortfolioFooter`).
- Numeración secuencial dinámica (`01`, `02`, ...) calculada **solo** sobre secciones y módulos activos con datos (en `src/pages/index.astro`), sin repetir numeraciones innecesarias dentro de sub-elementos.
- Enlaces editoriales `.ed-link` con subrayado animado por `scaleX` y flecha `.ed-arrow` con desplazamiento diagonal sutil (`translate(2.5px, -2.5px)`).
- Botones `.ed-btn--primary` (fondo `--ink`, hover `--accent`, estado `:active` y `:disabled`) y `.ed-btn--secondary` (borde `--border-strong`, fondo transparente).
- Diferenciación clara en `projects`: `featured: true` en formato protagónico de 12 cols (`7 + 5`, portada `16/10`) y proyectos regulares en grilla editorial de 2 columnas.
- Cubiertas sin imagen (avatar monograma y proyectos) construidas con superficie `--surface`, marco fino `1px` y composición tipográfica limpia (sin grillas cuadriculadas).
- Uso de `BlogList` de `@kropy/ui-blocks` estilizado vía el bridge `--kropy-*` en `editorial.css`.

### A Evitar
- Sombras elevadas (`box-shadow`), glassmorphism (`backdrop-filter`), gradientes neón o glows de fondo.
- Animaciones infinitas decorativas (ej. anillos pulsantes en el indicador de disponibilidad).
- Múltiples colores de acento compitiendo entre sí (un solo `--accent`).
- Nubes de badges/pills de colores, emojis decorativos o barras de progreso porcentuales en habilidades.
- Duplicar encabezados en eyebrow + `<h2>` o dejar índices saltados cuando se desactiva un módulo (`403 MODULE_DISABLED`).

---

## 5. Estados Interactivos, Fallbacks y Viewports Críticos

- **Estados interactivos completos:**
  - `:hover`, `:focus-visible` (`outline: 2px solid var(--accent); outline-offset: 3px;`), `:active` (`transform: translateY(1px)` en controles táctiles) y `:disabled` (`opacity: 0.45; cursor: not-allowed;`).
  - Skip-link `.ed-skip-link` accesible y `::selection` en `--accent` con texto `--accent-contrast`.
  - Botón "Copiar email" en `PortfolioContact` con feedback inmediato (`Copiado ✓`), anuncio `aria-live="polite"` y fallback de portapapeles.
  - `@media (prefers-reduced-motion: reduce)` en `editorial.css` anulando transiciones, animaciones y `scroll-behavior`.
- **Fallbacks de contenido y medios:**
  - Si faltan avatar, portadas de proyectos, CV o redes sociales, cada bloque colapsa limpiamente o muestra su cubierta tipográfica minimalista sin contenedores vacíos ni enlaces muertos.
  - Rutas `/blog/[...slug].astro` y `/galeria/[...slug].astro` retornan `[]` cuando el módulo está inactivo o vacío.
  - Ante `siteStatus.suspended === true`, `PortfolioLayout` omite fuentes, `customCss`, script de tema, header y footer, mostrando solo `<ServiceUnavailable />`.
- **Viewports críticos (cero overflow horizontal):**
  - `375px`: menú móvil accesible en `PortfolioHeader` con cierre por `Escape`/click externo, titulares `Newsreader` fluidos sin desborde.
  - `768px`: transición limpia de grillas de proyectos, capacidades y galería.
  - `1280px` / `1440px`: retícula de 12 columnas contenida en `1120px` con ritmo vertical generoso y jerarquía clara.
