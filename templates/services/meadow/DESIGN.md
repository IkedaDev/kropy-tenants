# DESIGN.md — `@kropy/tpl-services-meadow` (`templates/services/meadow`)

Sistema de diseño luminoso, orgánico y cercano (**Meadow — Teal Mineral & Coral**) para la plantilla comercial de servicios profesionales, clínicas, centros de bienestar y atención personalizada de Kropy.

---

## 1. Dirección Visual y Personalidad

- **Propósito y enfoque:** Plantilla comercial orientada a negocios de servicios con atención presencial o programada (demostrada con **Clínica Veterinaria Brisa**, 100% adaptable a clínicas dentales, centros médicos, estética, peluquería, terapias o servicios locales).
- **Personalidad:** Limpia, luminosa, confiable y afectiva. Combina un lienzo blanco mineral fresco (`#FAFDFC`) con formas orgánicas suaves en teal clínico (`#0F766E`), un único acento cálido en coral terracota (`#C95222`) reservado para las acciones principales de reserva/agendamiento, tarjetas de esquinas generosas (`18px`–`22px`) con elevación contenida y un cierre en azul petróleo nocturno (`#0D2430`) que ancla toda la experiencia.
- **Modos y presets nativos (`theme_preset`):**
  - **`meadow-light` (Teal Mineral & Coral — preset principal):** Superficie base `#FAFDFC`, bandas menta mineral `#F1F7F6`, tarjetas `#FFFFFF`, tinta petróleo `#102A33`, primario teal `#0F766E`, acento coral `#C95222`, footer petróleo nocturno `#0D2430`.
  - **`meadow-dark` (Petróleo Nocturno & Menta — preset alternativo):** Superficie base `#0C1B22`, bandas `#132730`, tarjetas `#18303B`, tinta clara `#F2F8F7`, primario menta luminosa `#38B2A5`, acento coral suave `#F08354`, footer `#071319`.
  - **Bridge con `@kropy/ui-blocks`:** `src/styles/meadow.css` remapea `--kropy-*` hacia los tokens `.mw-*` para mantener coherencia en `<ServiceUnavailable />` y `<NotFoundView />`.

---

## 2. Sistema Tipográfico

Escala estándar (`1rem = 16px`, `line-height: 1.65` en `body`). Fuentes cargadas de forma no bloqueante desde Google Fonts en `ServicesLayout.astro`:

- **Display / Titulares y Marca (`--font-display`):** `'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, sans-serif` (pesos `600`, `700`, `800`).
  - Hero `<h1>`: `clamp(2.35rem, 4.8vw, 3.85rem)`, `line-height: 1.06`, `letter-spacing: -0.028em`, `font-weight: 800`, `text-wrap: balance`.
  - Títulos de sección (`.mw-section-title`): `clamp(1.75rem, 3.2vw, 2.5rem)`, `line-height: 1.14`, `letter-spacing: -0.02em`, `font-weight: 700`.
- **Cuerpo / UI / Precios y Horarios (`--font-sans`):** `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (pesos `400`, `500`, `600`, `700`).
  - Prosa editorial y artículos: medida confortable `60ch`–`68ch`, `line-height: 1.72`.
  - Precios, duraciones y bloques de agenda: `font-variant-numeric: tabular-nums`.

---

## 3. Paleta, Tokens CSS y Personalización Dinámica (`site_settings` / `SITE_THEME`)

### Tokens principales (`src/styles/meadow.css`) — WCAG AA verificado

| Token CSS | `meadow-light` (default) | `meadow-dark` |
| --- | --- | --- |
| `--bg` | `#fafdfc` | `#0c1b22` |
| `--surface` | `#f1f7f6` | `#132730` |
| `--surface-card` | `#ffffff` | `#18303b` |
| `--ink` | `#102a33` (~14.5:1) | `#f2f8f7` (~15.2:1) |
| `--ink-secondary` | `#38535c` (~7.8:1) | `#c4d7d8` (~10.5:1) |
| `--ink-muted` | `#516b74` (~5.4:1) | `#96b2b5` (~6.8:1) |
| `--border-subtle` | `rgba(16, 42, 51, 0.1)` | `rgba(242, 248, 247, 0.12)` |
| `--border-strong` | `rgba(16, 42, 51, 0.22)` | `rgba(242, 248, 247, 0.24)` |
| `--primary` | `#0f766e` (~5.4:1 con `#fff`) | `#38b2a5` (~7.8:1 con `#08171c`) |
| `--primary-hover` | `#0b5e58` | `#4ec5b8` |
| `--primary-contrast` | `#ffffff` | `#08171c` |
| `--primary-soft` | `rgba(15, 118, 110, 0.11)` | `rgba(56, 178, 165, 0.16)` |
| `--accent` | `#c95222` (~4.65:1 con `#fff`) | `#f08354` (~7.2:1 con `#0c1b22`) |
| `--accent-hover` | `#a94118` | `#f59b74` |
| `--accent-contrast` | `#ffffff` | `#0c1b22` |
| `--accent-soft` | `rgba(201, 82, 34, 0.12)` | `rgba(240, 131, 84, 0.16)` |
| `--footer-bg` | `#0d2430` | `#071319` |
| `--footer-ink` | `#f2f8f7` | `#f2f8f7` |
| `--footer-muted` | `#b8cfd3` | `#a9c3c8` |

### Tintes pastel armónicos para medallones e íconos (`.mw-tone-*`)
- `mint`: fondo suave teal/menta + trazo `--primary`
- `coral`: fondo suave durazno + trazo `--accent`
- `sky`: fondo azul mineral suave + trazo `#1D6E99` (dark `#7AC2EB`)
- `amber`: fondo crema cálido + trazo `#9A6700` (dark `#E9B957`)

### Tokens dinámicos personalizados vía `site_settings` / `SITE_THEME` (NO romper)
Precedencia en `src/lib/ikeda.ts` (`buildMeadowDesign`): `site_settings.values` (API) → env var `SITE_THEME` → defaults de `src/blueprint.ts`.

| Clave en `blueprint.settings` | Efecto en DOM / CSS | Regla de preservación |
| --- | --- | --- |
| `theme_preset` (`meadow-light` \| `meadow-dark`) | Aplica `data-theme` y `data-color-mode` (`light` o `dark`) en `<html>`. | `:root, :root[data-color-mode='light']` y `:root[data-color-mode='dark']` sincronizados. |
| `primary_color` (default `#0F766E`) | Si viene en `remoteSettings.values.primary_color`, inyecta vía `buildSafeCssVarsRule`: `--primary`, `--primary-hover`, `--primary-soft`. | Ningún teal hardcodeado fuera de `:root`. |
| `accent_color` (default `#C95222`) | Si viene en `remoteSettings.values.accent_color`, inyecta vía `buildSafeCssVarsRule`: `--accent`, `--accent-hover`, `--accent-soft`. | Ningún coral/naranja hardcodeado fuera de `:root`. |
| `show_theme_toggle` (boolean, default `true`) | Controla el botón Claro/Oscuro en `Header.astro` y el script inline anti-FOUC (`kropy-meadow-color-mode`). | Cuando es `false`, omitir botón y **no leer ni escribir `localStorage`**. |
| `enable_organic_shapes` (boolean, default `true`) | Controla `data-organic="on" \| "off"` en `<html>` para activar/desactivar las formas curvas de fondo del hero y secciones. | En `off`, el layout mantiene espaciado y contraste intactos. |
| `favicon_url` (imagen opcional, omitido en default/values) | Sobrescribe `faviconHref` en `ServicesLayout.astro` (fallback `withBase('/favicon.svg')`). | Nunca usar `""` en `blueprint.ts`. |

---

## 4. Patrones Permitidos vs. Anti-Patrones

### Permitidos
- Prefijo CSS `.mw-*` exclusivo de esta plantilla.
- Hero split asimétrico con forma orgánica curva en `--primary` enmarcando la fotografía principal, seguido por la banda de 4 tarjetas flotantes de pilares (`.mw-highlights`) que solapa sutilmente el borde inferior del hero en desktop.
- Sección "Nosotros" 50/50 con retrato orgánico y grilla `2×2` de diferenciadores con checkmarks limpios.
- Banda de servicios/especialidades en medallones circulares con línea conectora punteada sutil en desktop, conectada al módulo `catalog` (`item_type === 'SERVICE'`) con enlace directo a `/agendar/?service=<id>`.
- Vitrina comercial de productos (`catalog`, `item_type !== 'SERVICE'`) en grilla de 4 columnas limpias con precio en `tabular-nums` y acción de consulta rápida.
- Banner CTA tipo cápsula (`border-radius: 28px`) en `--primary` con fotografía circular a la derecha invitando al calendario de disponibilidad.
- Calendario interactivo de disponibilidad (`/agendar/[...slug].astro`) consumiendo el endpoint público zero-PII `GET ${PUBLIC_API_URL}/events/v1/public/calendars/{id}/schedule` (sin `IKEDA_API_KEY` en cliente), con degradación limpia en modo demo.
- Galería (`/galeria/[...slug].astro`) con lightbox accesible sobre `<dialog>` nativo y Blog (`/blog/[...slug].astro`).

### Anti-Patrones a Evitar
- Stickers/clipart dispersos (huellas flotantes aleatorias) o íconos multicolor sin cohesión.
- Botones de carrito falsos sin flujo real de checkout.
- Colores hex hardcodeados en componentes fuera de `:root`.
- Importar `@kropy/astro-kit`, `@ikedadev/sdk` o `src/lib/ikeda.ts` en el script cliente del calendario.
- Omitir `withBase(...)` en rutas internas o imágenes locales (`/images/...`).
- Dejar rutas `/agendar`, `/galeria` o `/blog` generadas cuando su módulo está desactivado (`403 MODULE_DISABLED`) o vacío.

---

## 5. Estados Interactivos, Fallbacks y Viewports Críticos

- **Estados interactivos:** `:hover` sutil con elevación contenida, `:focus-visible` con anillo de alto contraste (`2px solid var(--accent)`, `outline-offset: 3px`), `:active` (`transform: translateY(1px)`), `:disabled` (`opacity: 0.45; cursor: not-allowed`).
- **Fallbacks de medios:** Si cualquier imagen del CMS viene vacía o falla, el componente renderiza un contenedor mineral limpio o monograma tipográfico sin `alt` roto ni huecos vacíos. Todas las imágenes remotas usan `referrerpolicy="no-referrer"`.
- **Movimiento reducido:** `@media (prefers-reduced-motion: reduce)` desactiva transiciones, animaciones y `scroll-behavior: smooth`.
- **Viewports críticos (cero overflow horizontal):** `375px` (móvil compacto, navegación plegable accesible, agenda en vista de día seleccionable), `768px` (tablet 2 columnas), `1280px` y `1440px` (desktop completo en contenedor `1200px`).
