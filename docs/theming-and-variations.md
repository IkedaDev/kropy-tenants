# Variaciones, Temas, Colores y Módulos

Esta guía documenta exactamente cómo parametrizar y variar una plantilla de `kropy-tenants` sin duplicar código, según la implementación actual de `@kropy/ui-blocks`, `@kropy/astro-kit` y las plantillas `templates/base` y `templates/portfolios/minimal`.

---

## 1. Tabla Completa de Variables de Entorno

Todas las variables son **de tiempo de build** (servidor). **Ninguna** lleva prefijo `PUBLIC_`. Solo las lee `src/lib/ikeda.ts` y `astro.config.mjs` de cada plantilla (jamás `@kropy/astro-kit`).

| Variable | Obligatoria | Secreto | Default | Descripción y comportamiento real |
| :--- | :---: | :---: | :--- | :--- |
| `GITHUB_TOKEN` | Sí (en `pnpm install`) | Sí | — | Usada por `.npmrc` para descargar `@ikedadev/sdk` desde GitHub Packages (`read:packages`). En GitHub Actions CI se soporta `PACKAGES_READ_TOKEN \|\| GITHUB_TOKEN`. |
| `IKEDA_API_URL` | Producción | No / Opcional | `""` | URL base del backend Kropy/IkedaDev (ej. `https://api.ikedadev.com`). Si falta junto con `IKEDA_API_KEY`, la plantilla compila en **modo demo local** con `src/lib/demo-data.ts`. |
| `IKEDA_API_KEY` | Producción | **Sí** | `""` | API Key del tenant (`X-Api-Key`). Jamás se expone al navegador; `scripts/audit-dist.mjs` falla el build si detecta rastros en `dist/`. |
| `IKEDA_TENANT_ID` | Recomendada | No | `undefined` | UUID del tenant usado por `resolveSiteStatus` / `getAstroSiteStatus` para sondeos de identidad. |
| `IKEDA_API_MODE` | No | No | `monolith` | Modo de ruteo del SDK: `'monolith'` o `'microservices'`. |
| `SITE_THEME` | No | No | `default` (`base`) / `minimal-light` (`portfolio/minimal`) | Preset visual aplicado al atributo `<html data-theme="...">`. Valores no reconocidos caen al default de cada plantilla. |
| `SITE_URL` | Recomendada | No | `undefined` | Dominio público canónico con `https://` (ej. `https://cliente.cl`). Cuando está definida, habilita `@astrojs/sitemap` y etiquetas `<link rel="canonical">`. |
| `SITE_BASE` | No | No | `'/'` | Prefijo de subruta usado en `astro.config.mjs` (`base`). Para clientes reales se omite (`'/'`); para el catálogo de demos `scripts/build-demos.mjs` inyecta ej. `'/templates/portfolio/minimal/'`. |
| `ALLOW_HTTP_URLS` | No | No | `'false'` | Si es `'true'`, permite URLs `http://` en `sanitizeSafeUrl` (únicamente para desarrollo local; en producción debe mantenerse `'false'`). |

---

## 2. Variaciones vía `SITE_THEME` (Presets Existentes)

Todos los temas viven centralizados en [packages/ui-blocks/src/styles/tokens.css](../packages/ui-blocks/src/styles/tokens.css) y se activan mediante `data-theme` en `BaseLayout.astro`.

| Valor de `SITE_THEME` | Plantilla que lo acepta | Estética definida en `tokens.css` |
| :--- | :--- | :--- |
| `default` | `templates/base` *(default)* | Fondo blanco, acento teal (`#0f766e`), sans-serif limpia, radios moderados. |
| `editorial` | `templates/base` | Fondo marfil cálido (`#faf8f5`), acento terracota (`#7c2d12`), títulos serif (`Georgia`), radios sutiles. |
| `minimal` | `templates/base` | Monocromático zinc/negro (`#18181b`), fondo blanco, acento teal (`#0f766e`). |
| `minimal-light` | `templates/portfolios/minimal` *(default)* | Alias visual de `minimal`: blanco/neutro limpio y sobrio para portafolios. |
| `minimal-dark` | `templates/portfolios/minimal` | Fondo oscuro tech (`#0b0f17` / `#111827`), primario cyan (`#38bdf8`), acento emerald (`#34d399`). |
| `minimal-classic` | `templates/portfolios/minimal` | Tono papel cálido (`#fdfbf7`), primario terracota (`#7c2d12`), tipografía serif estilo CV editorial. |

### Cómo agregar un nuevo preset de tema sin duplicar una plantilla
1. Agrega un nuevo bloque `[data-theme='mi-nuevo-tema'] { ... }` en [packages/ui-blocks/src/styles/tokens.css](../packages/ui-blocks/src/styles/tokens.css) sobrescribiendo únicamente las CSS Custom Properties necesarias.
2. Agrega `'mi-nuevo-tema'` al `Set` de temas válidos (`VALID_THEMES` o `VALID_PORTFOLIO_THEMES`) en el `src/lib/ikeda.ts` de la plantilla correspondiente.
3. Si quieres exponerlo en el catálogo de demos, agrega una entrada en `demos.config.mjs`.

---

## 3. Tokens CSS, Colores y Branding Dinámico

### Tokens disponibles en `@kropy/ui-blocks` (`tokens.css`)
- **Colores:** `--kropy-color-bg`, `--kropy-color-surface`, `--kropy-color-surface-alt`, `--kropy-color-border`, `--kropy-color-text`, `--kropy-color-text-muted`, `--kropy-color-primary`, `--kropy-color-primary-hover`, `--kropy-color-primary-contrast`, `--kropy-color-accent`, `--kropy-color-warning-bg`, `--kropy-color-warning-border`, `--kropy-color-warning-text`.
- **Tipografía:** `--kropy-font-sans`, `--kropy-font-heading`.
- **Geometría y layout:** `--kropy-radius-sm`, `--kropy-radius-md`, `--kropy-radius-lg`, `--kropy-radius-pill`, `--kropy-shadow-sm`, `--kropy-shadow-md`, `--kropy-container-max`, `--kropy-space-section`, `--kropy-space-gutter`.

### Estado actual del branding desde el portal SaaS (`tenants.config.branding`)
- **Hoy en el código:** `@ikedadev/sdk@0.1.2` ya expone `client.identity.getTenantBranding(tenantId)` (con `primaryColor`, `accentColor`, `themeMode`, `logoUrl`, `displayName`), pero **las plantillas `templates/base` y `templates/portfolios/minimal` todavía no consumen `tenants.config.branding` automáticamente**; hoy la personalización visual se controla vía `SITE_THEME`.
- **Patrón oficial para habilitar colores personalizados sin romper accesibilidad:**
  1. Leer `branding` en la capa de app (`src/lib/ikeda.ts`) y validar estrictamente el formato hexadecimal (`/^#[0-9a-fA-F]{6}$/`) antes de emitir CSS.
  2. Mapear solo tokens semánticos (`--kropy-color-primary`, `--kropy-color-accent`, y derivar `--kropy-color-primary-contrast` `#ffffff` o `#0f172a` según luminancia WCAG para garantizar contraste mínimo `>= 4.5:1`).
  3. Inyectar los overrides como variables CSS en `:root` desde un prop opcional/aditivo en `BaseLayout.astro` (nunca con estilos inline repartidos en cada componente).

---

## 4. Variaciones por Módulos Contratados y Downgrade Resiliente

Cada plantilla se auto-adapta a los módulos activos del tenant (`site_sections`, `catalog`, `blog`, `gallery`):

- **Detección explícita en `@kropy/astro-kit`:** `fetchCatalogModule`, `fetchBlogModule` y `fetchGalleriesModule` retornan `{ status: 'ENABLED' | 'EMPTY' | 'DISABLED' | 'SUSPENDED', items: T[] }`, apoyándose en `isModuleDisabledError(err)` para distinguir `403 MODULE_DISABLED` (o `404`/`405`) de `401` (suspensión).
- **Cuando un cliente renuncia a un módulo (`403 MODULE_DISABLED`) o no tiene ítems publicados (`EMPTY`):**
  - El sitio permanece **`ACTIVE`** (`suspended: false`); jamás se muestra `<ServiceUnavailable />` ni falla el build.
  - Los enlaces de navegación (header, footer y botones *"Ver todo"* en `index.astro`) se ocultan automáticamente.
  - Las rutas multipágina opcionales (`/blog`, `/galeria`) usan el patrón obligatorio **`[...slug].astro`**, retornando `[]` en `getStaticPaths()`. Resultado: **no se genera ningún HTML huérfano en `dist/`**, `@astrojs/sitemap` excluye la ruta y cualquier visita a una URL antigua recibe `404.astro` vía Cloudflare Workers (`not_found_handling: "404-page"`).
- **Reactivación sin código:** Como la plataforma congela datos sin eliminarlos, al reactivar el módulo en el panel el siguiente rebuild restaura navegación, secciones y rutas automáticamente.

---

## 5. Estados de Sitio (Suspensión y Mantenimiento)

`resolveSiteStatus(client, options)` envuelve `getAstroSiteStatus` de `@ikedadev/sdk/astro` y normaliza la razón pública en `SiteStatus.reason`:

| Estado del backend | `siteStatus.suspended` | `siteStatus.reason` | Qué ve el visitante en `BaseLayout.astro` |
| :--- | :---: | :--- | :--- |
| `ACTIVE` (o error transitorio 5xx/red) | `false` | `null` | Sitio normal con SEO habitual. |
| `SUSPENDED` con `MAINTENANCE` | `true` | `'MAINTENANCE'` | HTML minimalista con `<meta name="robots" content="noindex, nofollow" />` y `<ServiceUnavailable />` mostrando **"Sitio en mantenimiento"**. |
| `SUSPENDED` con `BILLING`, `ADMIN`, `ABUSE`, `UNKNOWN` o `401 Unauthorized` | `true` | `'UNAVAILABLE'` | HTML minimalista con `noindex, nofollow` y mensaje neutro **"Sitio web fuera de servicio"** (jamás se expone cobranza ni motivos internos). |

Cuando `suspended === true`, todos los loaders y `getStaticPaths()` cortocircuitan devolviendo colecciones vacías sin lanzar excepciones, `404.astro` también usa `BaseLayout.astro` y el build termina siempre en verde (exit code `0`).
