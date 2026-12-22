# DESIGN.md — `@kropy/tpl-portfolio-darkroom` (`templates/portfolios/darkroom`)

Sistema de diseño cinematográfico de alto contraste (**Darkroom — Obsidiana & Cobre**) para la plantilla comercial de landing/portafolio fotográfico de Kropy.

---

## 1. Dirección Visual y Personalidad

- **Propósito y enfoque:** Plantilla de landing y portafolio visual basada en **estilo visual cinematográfico** (demostrada con fotografía y formación visual, adaptable a cualquier estudio creativo o academia visual).
- **Personalidad:** Dramática, editorial y de alto contraste. Un lienzo negro obsidiana cálido (`#0E0B09`) con un único acento en cobre quemado (`#B54A1C` / `#E48050`), hero fotográfico a sangre completa con desvanecimiento inferior suave, abanico fotográfico interactivo de 4 tarjetas inclinadas y lista indexada (`01 /`, `02 /`, `03 /`) con divisores finos de `1px`.
- **Modos y presets nativos (`theme_preset`):**
  - **`darkroom-dark` (Obsidiana & Cobre — preset principal):** Superficie base `#0E0B09`, superficie elevada `#17120F`, tinta papel cálido `#F5EFEA`, acento cobre quemado `#B54A1C` (texto acento `#E48050`).
  - **`darkroom-light` (Galería Papel Cálido — preset alternativo):** Superficie papel `#F6F0E8`, superficie secundaria `#EDE4D8`, tinta obsidiana `#18120E`, acento cobre `#B54A1C` (texto acento `#9A3D15`).
  - **Bridge con `@kropy/ui-blocks`:** `src/styles/darkroom.css` remapea `--kropy-*` hacia los tokens `.dr-*` para mantener coherencia en `<ServiceUnavailable />` y `<NotFoundView />`.

---

## 2. Sistema Tipográfico

Escala estándar (`1rem = 16px`, `line-height: 1.65` en `body`). Fuentes cargadas de forma no bloqueante desde Google Fonts en `DarkroomLayout.astro`:

- **Display / Titulares y Marca (`--font-display`):** `'Outfit', -apple-system, BlinkMacSystemFont, sans-serif` (pesos `300`, `500`, `600`, `700`).
  - Marca de peso mixto: parte primaria `font-weight: 700` + parte secundaria `font-weight: 300`.
  - Hero `<h1>`: `clamp(2.5rem, 6.2vw, 4.75rem)`, `line-height: 0.98`, `letter-spacing: -0.02em`, `text-transform: uppercase`, `font-weight: 700`, `text-wrap: balance`.
  - Títulos de sección (`.dr-section-title`): `clamp(1.65rem, 3.2vw, 2.35rem)`, `line-height: 1.1`, `letter-spacing: 0.06em`, `text-transform: uppercase`, `font-weight: 600`.
- **Cuerpo / UI (`--font-sans`):** `'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (pesos `400`, `500`, `600`, `700`).
  - Prosa editorial y artículos: medida confortable `60ch`–`68ch`, `line-height: 1.74`.
- **Índices y Metadatos (`--font-mono`):** `'Space Mono', ui-monospace, SFMono-Regular, Menlo, monospace` (pesos `400`, `700`, `font-variant-numeric: tabular-nums`).
  - Reservado estrictamente para índices de lista (`01 /`, `02 /`), fechas (`EST. 2024`), conteo del lightbox (`01 / 04`) y tiempos de lectura.

---

## 3. Paleta, Tokens CSS y Personalización Dinámica (`site_settings` / `SITE_THEME`)

### Tokens principales (`src/styles/darkroom.css`) — WCAG AA verificado

| Token CSS | `darkroom-dark` (default) | `darkroom-light` |
| --- | --- | --- |
| `--bg` | `#0e0b09` | `#f6f0e8` |
| `--surface` | `#17120f` | `#ede4d8` |
| `--surface-elevated` | `#211a15` | `#fffdf9` |
| `--ink` | `#f5efea` | `#18120e` |
| `--ink-secondary` | `#c9bdb3` | `#4e4239` |
| `--ink-muted` | `#9e8f84` (~6.0:1) | `#695a4f` (~5.8:1) |
| `--border-subtle` | `rgba(245, 239, 234, 0.14)` | `rgba(24, 18, 14, 0.14)` |
| `--border-strong` | `rgba(245, 239, 234, 0.28)` | `rgba(24, 18, 14, 0.28)` |
| `--accent` | `#b54a1c` (~4.85:1 con `#fffdf9`) | `#b54a1c` (~4.85:1 con `#fffdf9`) |
| `--accent-hover` | `#9d3e15` | `#923912` |
| `--accent-text` | `#e48050` (~6.9:1 sobre `#0e0b09`) | `#9a3d15` (~6.1:1 sobre `#f6f0e8`) |
| `--accent-contrast` | `#fffdf9` | `#fffdf9` |
| `--accent-soft` | `rgba(181, 74, 28, 0.18)` | `rgba(181, 74, 28, 0.11)` |

### Tokens dinámicos personalizados vía `site_settings` / `SITE_THEME` (NO romper)
Precedencia en `src/lib/ikeda.ts` (`buildDarkroomDesign`): `site_settings.values` (API) → env var `SITE_THEME` → defaults de `src/blueprint.ts`.

| Clave en `blueprint.settings` | Efecto en DOM / CSS | Regla de preservación |
| --- | --- | --- |
| `theme_preset` (`darkroom-dark` \| `darkroom-light`) | Aplica `data-theme` y `data-color-mode` (`dark` o `light`) en `<html>`. | `:root, :root[data-color-mode='dark']` seguido de `:root[data-color-mode='light']` sin conflictos de especificidad. |
| `accent_color` (default `#B54A1C`) | Cuando viene configurado explícitamente en `remoteSettings.values.accent_color`, inyecta vía `buildSafeCssVarsRule`: `--accent`, `--accent-hover`, `--accent-text`, `--accent-contrast` y `--accent-soft`. | Cero hex cobre/naranja hardcodeados fuera de `:root`; todo componente consume tokens CSS. |
| `show_theme_toggle` (boolean, default `true`) | Controla el botón Dark/Light en `DarkroomHeader` y el script inline anti-FOUC (`kropy-darkroom-color-mode`). | Cuando es `false`, omitir botón y **no inyectar ni leer `localStorage`**. |
| `enable_fan_tilt` (boolean, default `true`) | Controla `data-fan-tilt="on" \| "off"` en `<html>` para activar/desactivar la inclinación en abanico de las 4 tarjetas del portafolio. | En `off` o `prefers-reduced-motion: reduce`, las tarjetas se muestran rectas. |
| `favicon_url` (imagen opcional, omitido en default/values) | Sobrescribe `faviconHref` en `DarkroomLayout` (fallback `withBase('/favicon.svg')`). | Nunca usar `""` en `blueprint.ts`. |

---

## 4. Patrones Permitidos vs. Anti-Patrones

### Permitidos
- Prefijo CSS `.dr-*` exclusivo de esta plantilla.
- Hero full-bleed con fotografía oscura, degradado inferior fundido a `--bg`, riel lateral de metadatos y titular geométrico en mayúsculas.
- Abanico fotográfico de 4 tarjetas redondeadas (`16px`) que se enderezan al hacer `:hover` (en móvil pasa a grilla limpia de 2 columnas sin overflow).
- Bloque asimétrico de programas/ofertas con retrato vertical a la izquierda y filas indexadas (`01 /`, `02 /`) separadas por `1px` a la derecha, alimentadas por `catalog` con fallback a `site_sections.offerings`.
- Portada de artículo de blog acotada (`.dr-article-cover`, `max-width: 44rem`, `aspect-ratio: 16 / 9`, `max-height: 23rem`).
- Breadcrumbs en bloque (`display: flex; width: fit-content; margin-bottom: 1.25rem;`) para evitar solapamiento con subtítulos.

### Anti-Patrones a Evitar
- Colores cobre/naranja hardcodeados en componentes fuera de `:root`.
- Envolver JS dentro de `{`...`}` en `<script is:inline>`.
- Dejar botones `#contacto` sin destino `id="contacto"` cuando alguna sección opcional no está publicada.
- Overflow horizontal por las tarjetas rotadas del abanico (`overflow-x: clip` en `.dr-page` y `.dr-fan`).
