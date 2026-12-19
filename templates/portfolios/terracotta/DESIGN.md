# DESIGN.md — `@kropy/tpl-portfolio-terracotta` (`templates/portfolios/terracotta`)

Sistema de diseño editorial cálido, ilustrado y táctil (**Terracotta / Taller Creativo**) para la plantilla comercial de portafolio visual de Kropy.

---

## 1. Dirección Visual y Personalidad

- **Propósito y enfoque:** Plantilla de portafolio basada en **estilo visual** (agnóstica al rubro, aunque demostrada con una diseñadora gráfica e ilustradora), ideal para creativos, diseñadores, ilustradores, estudios de marca y freelancers que buscan cercanía, oficio artesanal y una narrativa visual memorable.
- **Personalidad:** Cálida, editorial y táctil. Un marco cromático en espresso profundo (`#22160F` en header y footer) encierra un lienzo de papel crema (`#FAF3E8`) alternado con bandas en pergamino durazno (`#F4E7D5`), acentos en terracota vibrante (`#C45314` / `#E47429`), retratos en formato Polaroid con cinta adhesiva, tarjetas suaves de esquinas redondeadas (`16px`) y trazos botánicos/orgánicos discretos.
- **Modos y presets nativos (`theme_preset`):**
  - **`terracotta-warm` (Papel Crema & Terracota — preset principal):** Superficie papel crema `#FAF3E8`, banda cálida `#F4E7D5`, tarjeta marfil `#FFFDF9`, tinta espresso `#2B1B12`, marco header/footer `#22160F`, acento terracota `#C45314` (texto/enlaces `#A8430D`, decorativo `#E47429`).
  - **`terracotta-espresso` (Estudio Nocturno — preset alternativo):** Superficie espresso tostado `#1A120D`, banda cacao `#231811`, tarjeta nogal `#2B1E16`, marco header/footer `#120C08`, tinta crema `#F8EFE4`, acento mandarina cálida `#F08A43` (texto/enlaces `#F49A59`).
  - **Bridge con `@kropy/ui-blocks`:** `src/styles/terracotta.css` remapea `--kropy-*` hacia los tokens `.tc-*` para mantener coherencia visual en `<ServiceUnavailable />` y `<NotFoundView />`.

---

## 2. Sistema Tipográfico

Escala estándar (`1rem = 16px`, `line-height: 1.65` en `body`). Fuentes cargadas de forma no bloqueante desde Google Fonts en `TerracottaLayout.astro`:

- **Display / Titulares (`--font-display`):** `'Fraunces', Georgia, 'Times New Roman', serif` (pesos `500`, `600`, `700`, eje óptico suave).
  - Hero `<h1>`: `clamp(2.35rem, 4.8vw, 3.85rem)`, `line-height: 1.08`, `letter-spacing: -0.025em`, `font-weight: 700`, `text-wrap: balance`.
  - Títulos de sección (`.tc-section-title`): `clamp(1.85rem, 3.4vw, 2.65rem)`, `line-height: 1.14`, `letter-spacing: -0.02em`, `font-weight: 700`.
- **Acento Manuscrito (`--font-script`):** `'Caveat', cursive` (pesos `600`, `700`).
  - Uso **estrictamente dosificado**: firma de marca en header/footer, saludo corto en el hero y el fragmento resaltado (`headline_accent`) del `<h1>`. Nunca en párrafos, navegación ni botones.
- **Cuerpo / UI (`--font-sans`):** `'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (pesos `400`, `500`, `600`, `700`).
  - Prosa y artículos: medida confortable `60ch`–`68ch`, `line-height: 1.72`.
  - Porcentajes de habilidades y contadores: `font-variant-numeric: tabular-nums`.

---

## 3. Paleta, Tokens CSS y Personalización Dinámica (`site_settings` / `SITE_THEME`)

### Tokens principales (`src/styles/terracotta.css`) — WCAG AA verificado

| Token CSS | `terracotta-warm` (default) | `terracotta-espresso` |
| --- | --- | --- |
| `--bg` | `#faf3e8` | `#1a120d` |
| `--surface-band` | `#f4e7d5` | `#231811` |
| `--surface-card` | `#fffdf9` | `#2b1e16` |
| `--chrome-bg` | `#22160f` | `#120c08` |
| `--chrome-ink` | `#faf3e8` | `#f8efe4` |
| `--chrome-muted` | `#d6c7b8` | `#cbb9a8` |
| `--ink` | `#2b1b12` | `#f8efe4` |
| `--ink-secondary` | `#5c4334` | `#d7c5b3` |
| `--ink-muted` | `#6e5342` (~5.3:1) | `#b09b88` (~6.1:1) |
| `--border-subtle` | `#eadaca` | `#3d2c21` |
| `--border-strong` | `#d4bba1` | `#584132` |
| `--accent` | `#c45314` (~4.57:1 con blanco) | `#f08a43` (~7.1:1 con `#1a120d`) |
| `--accent-hover` | `#a6420c` | `#f69f61` |
| `--accent-text` | `#a8430d` (~5.45:1 sobre `--bg`) | `#f49a59` (~7.9:1 sobre `--bg`) |
| `--accent-warm` | `#e47429` | `#e47429` |
| `--accent-contrast` | `#fffdf9` | `#1a120d` |
| `--accent-soft` | `rgba(196, 83, 20, 0.11)` | `rgba(240, 138, 67, 0.16)` |

### Tokens de layout, superficies de navegador y movimiento
- **Contenedor:** `--container-max: 1180px` (`.tc-container` usa `width: min(100% - clamp(2rem, 5vw, 4rem), var(--container-max))`).
- **Header:** `--header-height: 4.5rem`, fondo sólido `--chrome-bg`, sticky con `scroll-padding-top: calc(var(--header-height) + 1.5rem)`.
- **Bandas alternadas:** `.tc-section` (`--bg`) y `.tc-section--band` (`--surface-band`), con `padding-block: clamp(3.75rem, 7vw, 5.75rem)`.
- **Radios y elevación:** tarjetas `16px`, miniaturas de proyectos `14px`, botones píldora `999px`, sombra suave y contenida `0 8px 24px rgba(43, 27, 18, 0.06)` solo en tarjetas y Polaroid.
- **Superficies del navegador:** `::selection` (`--accent` / `--accent-contrast`), `caret-color: var(--accent)`, `scrollbar-color` tematizado, `text-underline-offset: 0.22em`.
- **Motion:** `--ease-warm: cubic-bezier(0.22, 1, 0.36, 1)`, `--duration-fast: 160ms`, `--duration-base: 260ms`. Respeto estricto a `@media (prefers-reduced-motion: reduce)`.

### Tokens dinámicos personalizados vía `site_settings` / `SITE_THEME` (NO romper)
Precedencia en `src/lib/ikeda.ts` (`buildTerracottaDesign`): `site_settings.values` (API) → env var `SITE_THEME` → defaults de `src/blueprint.ts`.

| Clave en `blueprint.settings` | Efecto en DOM / CSS | Regla de preservación |
| --- | --- | --- |
| `theme_preset` (`terracotta-warm` \| `terracotta-espresso`) | Aplica `data-theme` y `data-color-mode` (`light` o `dark`) en `<html>`. | Mantener sincronizados `:root[data-color-mode='light']` y `:root[data-color-mode='dark']`. |
| `accent_color` (default `#C45314`) | Cuando viene configurado explícitamente en `remoteSettings.values.accent_color`, inyecta vía `buildSafeCssVarsRule` sobre `DEFAULT_CSS_VARS_SELECTOR`: `--accent`, `--accent-hover`, `--accent-text`, `--accent-warm` y `--accent-soft`. | En modo demo/default sin override remoto, respetar los valores curados de cada preset para garantizar WCAG AA. |
| `show_theme_toggle` (boolean, default `true`) | Controla el botón Claro/Oscuro en `TerracottaHeader` y el script inline anti-FOUC (`kropy-terracotta-color-mode` en `localStorage`). | Cuando es `false`, omitir el botón y **no inyectar ni leer `localStorage`**, forzando siempre `theme_preset`. |
| `show_decorative_accents` (boolean, default `true`) | Controla `data-accents="on" \| "off"` en `<html>` para mostrar u ocultar los trazos botánicos/orgánicos de margen. | Permitir desactivar ornamentos sin romper el espaciado ni el balance del layout. |
| `favicon_url` (imagen opcional, omitido en default/values) | Sobrescribe `faviconHref` en `TerracottaLayout` (fallback `withBase('/favicon.svg')`). | Nunca usar `""` en `blueprint.ts`; conservar `withBase('/favicon.svg')` como respaldo. |

---

## 4. Patrones Permitidos vs. Anti-Patrones

### Permitidos
- Prefijo CSS `.tc-*` exclusivo de esta plantilla.
- Header y footer en `--chrome-bg` oscuro enmarcando las secciones cálidas alternadas.
- Retrato Polaroid (`.tc-polaroid`) con ligera rotación `-2.5deg` en desktop (recta en `prefers-reduced-motion` y móvil compacto) y cinta decorativa CSS pura.
- Grilla de 4 columnas para servicios, 5 columnas cuadradas (`1:1`) para proyectos destacados, 2 columnas para toolkit (insignias + barras de dominio) y 3 columnas para testimonios con insignia circular de comilla (`“`).
- Banner CTA pre-footer en `--accent` a ancho completo con botón píldora de contraste claro y postal ilustrada.
- Degradación silenciosa de módulos opcionales (`gallery`, `blog`, `catalog`) sin enlaces muertos ni placeholders.
- Lightbox nativo accesible sobre `<dialog>` en `/galeria/[...slug].astro`.

### Anti-Patrones a Evitar
- Mezclar clases de otras plantillas (`.dr-*`, `.ed-*`, `.an-*`).
- Usar `Caveat` en cuerpo de texto, enlaces de navegación o botones.
- Usar texto gris neutro frío (`#888`, `#64748b`) sobre papel crema o cacao; todos los neutros deben tener matiz cálido.
- Hardcodear logos con copyright de terceros en el toolkit; usar insignias tipográficas configurables desde CMS.
- Omitir `withBase(...)` en rutas internas o activos locales (`/images/...`).
- Inyectar JS innecesario o exponer variables de entorno en cliente.

---

## 5. Estados Interactivos, Fallbacks y Viewports Críticos

- **Estados interactivos:** `:hover` sutil en tarjetas y botones píldora, `:focus-visible` con anillo de `2px solid var(--accent-warm)` (`outline-offset: 3px`), `:active` con ligera compresión (`scale(0.985)`).
- **Fallbacks de medios:** Si una imagen de hero, retrato, proyecto, avatar o artículo viene vacía, se renderiza un fallback tipográfico cálido (monograma o marco editorial limpio) sin `alt` roto ni huecos vacíos. Todas las imágenes remotas incluyen `referrerpolicy="no-referrer"`.
- **Viewports críticos (cero overflow horizontal):** `375px` (móvil compacto, navegación plegable con `<details>`/botón accesible, 1 columna), `768px` (tablet, 2 columnas), `1280px` y `1440px` (desktop completo con 4/5 columnas según sección).
