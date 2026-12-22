# DESIGN.md — `@kropy/anami-masoterapia` (`apps/anami-masoterapia`)

Sistema de diseño a medida de **Anami Masoterapia** (Temuco y Padre las Casas, Chile — `temucomasajes.cl`). Sitio custom independiente (Fase 2) con sistema SCSS propio, escala `1rem = 10px` y convención BEM `.an-*`.

---

## 1. Dirección Visual y Personalidad

- **Propósito y rubro:** Sitio web comercial, editorial (blog de bienestar) y agenda pública interactiva para un estudio de masoterapia terapéutica y relajación.
- **Personalidad:** Cálida, orgánica, serena y confiable. Combina fondos crema cálidos, tonos terracota/arcilla suaves, tipografía geométrica ligera con acentos serif elegantes y firma caligráfica personal.
- **Independencia de diseño:** Este proyecto **NO** consume `packages/ui-blocks/src/styles/tokens.css` ni presets `SITE_THEME`. Su fuente de verdad visual vive en `src/styles/main.scss` (abstracts, base, layout, components) y `src/features/agenda/styles/agenda.scss`.

---

## 2. Escala `rem` y Sistema Tipográfico

> **REGLA CRÍTICA DE ESCALA:** `src/styles/base/_base.scss` fija `html { font-size: 62.5%; }`, por lo que **`1rem = 10px`** en todo el sitio (`body` usa `font-size: 1.6rem` = `16px`). Toda medida nueva en `rem` debe calcularse en base 10 (ej. `2.4rem = 24px`, `1.4rem = 14px`) y **nunca** asumiendo `1rem = 16px`.

### Familias tipográficas (Google Fonts cargadas en `SeoHead.astro`)
- **Principal (`$font-main`):** `"Outfit", sans-serif` — pesos `300` (`$font-weight-light`), `400` (`$font-weight-regular`), `500` (`$font-weight-medium`), `700` (`$font-weight-bold`).
- **Acento editorial (`$font-accent`):** `"Playfair Display", serif` — pesos `300`, `400`, `500`.
- **Firma personal (`$font-signature`):** `"Dancing Script", cursive` — peso `400`.

### Escala tipográfica BEM verificada (`src/styles/base/_typography.scss`)
- `.an-text--display`: `3.5rem` (`35px`, `2.5rem` en `<= 768px`), peso `300`, `line-height: 1.1`, `$font-accent`, `letter-spacing: -0.02em`.
- `.an-text--h1`: `4rem` (`40px`), peso `300`, `line-height: 1.2`, `$font-main`.
- `.an-text--h2`: `2rem` (`20px`), peso `300`, `line-height: 1.3`, `$font-main`.
- `.an-text--h3`: `1.5rem` (`15px`), peso `400`, `line-height: 1.4`, `$font-main`.
- `.an-text--subtitle`: `1.28rem` (`12.8px`), peso `500`, `uppercase`, `letter-spacing: 3px`, color `clr("brand", "primary")`.
- `.an-text--body`: `1.76rem` (`17.6px`), peso `300`, `line-height: 1.8`, color `clr("text", "light")`.
- `.an-text--signature`: `3.2rem` (`32px`, `2.8rem` en `<= 768px`), peso `400`, `$font-signature`, color `clr("brand", "primary")`.
- `.an-text--link`: `1.52rem` (`15.2px`), peso `500`, color `clr("brand", "primary")`, hover oscurecido `-10%` con expansión de `gap` (`0.8rem` → `1.2rem`).

---

## 3. Paleta y Tokens SCSS Locales

### Mapa `$anami-colors` (`src/styles/abstracts/_colors.scss`)
Acceso obligatorio mediante la función `@function clr($group, $variant: "main")`:

| Grupo | Variante | Valor Hex | Uso principal |
| --- | --- | --- | --- |
| `text` | `main` | `#4a403a` | Texto principal (marrón cacao profundo) |
| `text` | `light` | `#6b5f59` | Texto secundario WCAG AA (~6.0:1 sobre `#fffcfa`), descripciones, hints |
| `bg` | `body` | `#fffcfa` | Fondo global cálido (`--anami-bg-body` en `global.css`) |
| `bg` | `surface` | `#ffffff` | Tarjetas, panel de agenda, superficies elevadas |
| `bg` | `footer` | `#f5f0ee` | Fondo del pie de página |
| `brand` | `primary` | `#c47f6b` | Terracota decorativo (bordes, íconos grandes, subrayados) |
| `brand` | `primary-dark` | `#9c5642` | Terracota accesible WCAG AA (~5.2:1 con texto blanco en CTAs y texto acento sobre crema) |
| `brand` | `secondary` | `#e8d3cd` | Terracota suave / bordes y fondos secundarios |
| `brand` | `blob` | `#f9ebe7` | Fondo orgánico sutil, estados hover/activos de agenda |
| `feedback` | `success` | `#1f7a5c` | Confirmaciones / CTA WhatsApp accesible WCAG AA |
| `feedback` | `danger` | `#b9291f` | Errores / estados críticos |
| `feedback` | `warning` | `#b56c24` | Advertencias / cupos limitados |
| `feedback` | `info` | `#346f8e` | Información neutral |
| `feedback` | `offer-bg` / `offer-text` | `#f6e7e1` / `#7e3d2b` | Badges de promociones automáticas |
| `feedback` | `happy-bg` / `happy-text` | `#e9f3ee` / `#1d5d46` | Badges y bloques horarios *Happy Hour* |

### Variables estructurales y mixins (`_variables.scss` y `_mixins.scss`)
- **Radios:** `$radius-sm: 8px`, `$radius-md: 12px`, `$radius-lg: 24px`, `$radius-pill: 50px`.
- **Sombras suaves:**
  - `$shadow-soft: 0 1rem 4rem -1rem rgba(74, 64, 58, 0.08)`
  - `$shadow-hover: 0 2rem 4rem -0.5rem rgba(196, 127, 107, 0.15)`
- **Transición base:** `$transition-base: all 0.3s ease`.
- **Breakpoints (`@include respond-to($bp)` — `max-width`):**
  - `"mobile"`: `480px`
  - `"tablet"`: `768px`
  - `"desktop"`: `1024px`
- **Mixins reutilizables:** `respond-to($breakpoint)`, `flex-center`, `text-style($size, $weight, $lh, $family)`.

---

## 4. Convención BEM `.an-*`, Patrones Permitidos y Anti-Patrones

### Convención y patrones permitidos
- **Prefijo BEM obligatorio `.an-*`** en todo el sistema:
  - Layout: `.an-container` (`max-width: 120rem` / `1200px`, padding lateral `3.2rem` desktop y `2.4rem` `<= 768px`), `.an-section--padding` (`9.6rem 0` desktop, `6.4rem 0` `<= 768px`).
  - Tipografía: `.an-text--display`, `.an-text--h1/h2/h3`, `.an-text--subtitle`, `.an-text--body`, `.an-text--signature`, `.an-text--link`, modificadores `--center`, `--primary`, `--light`, `--white`.
  - Botones (`.an-button`): forma pill (`$radius-pill`), variantes sólidas (`--success`, `--danger`/`--error`, `--warning`, `--info`), variantes outline (`--outline`, `--outline-success/danger/warning/info`), ancho completo (`--full`) y tamaños (`--sm`, default, `--lg`, `--xl`, `--xxl`).
  - Agenda pública interactiva (`src/features/agenda/styles/agenda.scss`): bloque `.an-agenda` y elementos `.an-agenda__header`, `.an-agenda__nav-btn`, `.an-agenda__controls`, etc., con bordes sutiles `rgba(clr("brand", "primary"), 0.14)` y radio `$radius-lg` (`$radius-md` en `<= 768px`).
- **Compensación de navbar sticky:** `div[id] { scroll-margin-top: 100px; }` en `src/styles/global.css`.
- **Botón flotante de WhatsApp:** `WhatsappButton.astro` debe mantenerse accesible sin tapar controles críticos de la agenda en móvil.

### A Evitar
- Mezclar tokens `--kropy-*` o clases `.ed-*` dentro de Anami, o introducir valores en `rem` calculados con base `16px`.
- Colores fríos/neón o fondos oscuros agresivos que rompan la calidez terapéutica (`#fffcfa` / `#c47f6b` / `#4a403a`).
- Textos en `#8c817c` (`clr("text", "light")`) a tamaños muy pequeños sobre superficies rosadas/crema si comprometen contraste WCAG AA (preferir `clr("text", "main")` para textos pequeños y etiquetas críticas).
- Tocar `public/` o rutas sin considerar que el sitio opera bajo dominio propio (`temucomasajes.cl`, sin `SITE_BASE` de subruta).

---

## 5. Estados Interactivos, Fallbacks y Viewports Críticos

- **Estados interactivos:**
  - `.an-button`: hover oscurece `10%`, `translateY(-2px)` y `$shadow-hover`; `:disabled` aplica `opacity: 0.5`, `cursor: not-allowed`, `filter: grayscale(0.5)`.
  - `.an-agenda__nav-btn`: hover cambia a borde `clr("brand", "primary")` y fondo `clr("brand", "blob")`; `:focus-visible` aplica `outline: 2px solid clr("brand", "primary"); outline-offset: 2px;`; `:disabled` aplica `opacity: 0.42`; estado activo `.is-active`.
  - Asegurar `:focus-visible` visible en todos los botones `.an-button`, enlaces `.an-text--link` y controles de agenda, además de respetar `@media (prefers-reduced-motion: reduce)` en transiciones y `scroll-behavior`.
- **Fallbacks de contenido y estado:**
  - Ante `siteStatus.suspended === true`, `HomeLayout.astro` omite `GoogleAnalitycs`, `Navbar`, `Footer`, `WhatsappButton` y `<slot />`, mostrando solo `<ServiceUnavailable />` con `noindex, nofollow`.
  - La agenda pública (`/agenda`) debe mostrar estados claros de carga, sin horas disponibles y error de conexión con el backend de agenda, sin romper el layout.
  - Imágenes de servicios, bio y blog con fallback seguro y `referrerpolicy="no-referrer"` cuando provengan de orígenes remotos.
- **Viewports críticos:**
  - `375px` (`<= 480px` `"mobile"`): controles de `.an-agenda` y tarjetas de `ServiceGrid` apilados limpiamente, padding compacto (`1.8rem 1.4rem` en agenda), botón flotante de WhatsApp sin obstruir CTAs, cero overflow horizontal.
  - `768px` (`"tablet"`): padding de `.an-container` reducido a `2.4rem`, `.an-section--padding` a `6.4rem 0`, escalas tipográficas responsivas activas.
  - `1280px` / `1440px`: contenido contenido en `120rem` (`1200px`) con espaciado vertical amplio (`9.6rem`).
