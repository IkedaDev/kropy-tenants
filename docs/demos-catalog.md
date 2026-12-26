# Catálogo Unificado de Demos (`kropy-templates`)

El monorepo puede compilar y desplegar un **único proyecto estático unificado** en Cloudflare Workers Static Assets (`kropy-templates`, diseñado para servirse en `https://kropy-templates.ikedadev.com` o `*.workers.dev`) alojando cada plantilla y variante de tema en su propia subruta, **sin alterar** el despliegue independiente en `/` para clientes reales.

---

## 1. Cómo Funciona

| Pieza | Archivo | Rol |
| :--- | :--- | :--- |
| **Manifiesto de demos** | [demos.config.mjs](../demos.config.mjs) | Array `DEMOS` con `id`, `name`, `description`, `category`, `packageName`, `packageDir`, `routePath`, `theme` y `envPrefix`. |
| **Subruta dinámica** | `astro.config.mjs` de cada plantilla | Lee `base: process.env.SITE_BASE \|\| '/'` y `site: process.env.SITE_URL`. |
| **Resolución de rutas** | `src/lib/base.ts` (`withBase`) | Prefija rutas root-relative (`/favicon.svg`, `/images/...`, `/blog`, `/#proyectos`) con `import.meta.env.BASE_URL` sin generar `//`, respetando URLs externas (`https://`, `mailto:`, `tel:`) y anclas puras (`#contacto`). |
| **Builder unificado** | [scripts/build-demos.mjs](../scripts/build-demos.mjs) | Limpia `dist-demos/`, genera `index.html`, `404.html` y `_headers`, compila cada demo con su `SITE_BASE` y `SITE_THEME`, copia cada `dist/` a `dist-demos/<routePath>/`, verifica el prefijo `<routePath>_astro/` y corre auditoría Zero-Leak. |
| **Worker único** | [wrangler.demos.jsonc](../wrangler.demos.jsonc) | `name: "kropy-templates"`, `assets.directory: "./dist-demos"`, `not_found_handling: "404-page"`, `observability` habilitado. |

### Demos registradas actualmente en `demos.config.mjs` (10 variantes)
- `/templates/base/` — `@kropy/site-base` (`theme: default`)
- `/templates/portfolio/minimal/` — `@kropy/tpl-portfolio-minimal` (`theme: minimal-light`)
- `/templates/portfolio/minimal-dark/` — `@kropy/tpl-portfolio-minimal` (`theme: minimal-dark`)
- `/templates/portfolio/minimal-classic/` — `@kropy/tpl-portfolio-minimal` (`theme: minimal-classic`)
- `/templates/portfolio/darkroom/` — `@kropy/tpl-portfolio-darkroom` (`theme: darkroom-dark`)
- `/templates/portfolio/darkroom-light/` — `@kropy/tpl-portfolio-darkroom` (`theme: darkroom-light`)
- `/templates/portfolio/terracotta/` — `@kropy/tpl-portfolio-terracotta` (`theme: terracotta-warm`)
- `/templates/portfolio/terracotta-espresso/` — `@kropy/tpl-portfolio-terracotta` (`theme: terracotta-espresso`)
- `/templates/services/meadow/` — `@kropy/tpl-services-meadow` (`theme: meadow-light`)
- `/templates/services/meadow-dark/` — `@kropy/tpl-services-meadow` (`theme: meadow-dark`)

---

## 2. Cómo Agregar una Nueva Plantilla o Variante de Tema

1. Asegúrate de que la plantilla soporte `SITE_BASE` en su `astro.config.mjs` y use `withBase(...)` para navegación, `favicon.svg` e imágenes locales en `public/images/`.
2. Agrega un nuevo objeto al array `DEMOS` en [demos.config.mjs](../demos.config.mjs):
   ```js
   {
     id: 'portfolio-bento-light',
     name: 'Portafolio Bento — Light',
     description: 'Diseño modular en grilla tipo bento para creativos y desarrolladores.',
     category: 'Portafolios',
     packageName: '@kropy/tpl-portfolio-bento',
     packageDir: 'templates/portfolios/bento',
     routePath: '/templates/portfolio/bento/',
     theme: 'bento-light',
     envPrefix: 'DEMO_PORTFOLIO_BENTO',
   }
   ```
3. Ejecuta y verifica localmente:
   ```bash
   pnpm build:demos
   npx wrangler dev --config wrangler.demos.jsonc
   npx wrangler deploy --config wrangler.demos.jsonc --dry-run
   ```

---

## 3. Configuración del Worker `kropy-templates` en Cloudflare Workers Builds

| Campo en Cloudflare Workers Builds | Valor |
| :--- | :--- |
| **Project / Worker name** | `kropy-templates` |
| **Production branch** | `main` |
| **Root directory** | `/` |
| **Build command** | `pnpm install --frozen-lockfile && pnpm build:demos` |
| **Deploy command** | `npx wrangler deploy --config wrangler.demos.jsonc` |
| **Build Watch Paths (Include)** | `templates/**`, `packages/**`, `demos.config.mjs`, `scripts/build-demos.mjs`, `wrangler.demos.jsonc`, `pnpm-workspace.yaml` |
| **Build Watch Paths (Exclude)** | `pnpm-lock.yaml`, `apps/**`, `docs/**` |
| **Build Variables** | `GITHUB_TOKEN` *(Secret con `read:packages`)*. **No** definir `SITE_URL`: `scripts/build-demos.mjs` fija siempre `DEMOS_ORIGIN` (`https://kropy-templates.ikedadev.com`) para evitar canonicals apuntando a `*.workers.dev`. |

> **Nota sobre Custom Domain (`kropy-templates.ikedadev.com`):** En Cloudflare, un Custom Domain solo puede conectarse directamente a un Worker que viva en la **misma cuenta de Cloudflare** donde reside la zona DNS `ikedadev.com`. Si el Worker se despliega en una cuenta separada (ej. cuenta `kropy-templates`), operará bajo su subdominio `*.workers.dev`.

---

## 4. Modo Demo Local vs. Demo Conectada en Vivo al SaaS

### Por defecto: Modo Demo Local (sin backend)
- `scripts/build-demos.mjs` limpia deliberadamente `IKEDA_API_KEY`, `IKEDA_API_URL` e `IKEDA_TENANT_ID` antes de compilar cada demo.
- Sin credenciales, cada plantilla compila usando su `src/lib/demo-data.ts` + activos reales en `public/images/` (cero dependencia de base de datos o APIs encendidas).

### Opcional: Conectar una demo específica en vivo al SaaS
Si deseas que una demo específica del catálogo muestre datos reales editables desde `portal/web`:
1. Crea 1 tenant demo en `portal/web` y genera su `API Key`.
2. Revisa el `envPrefix` de esa demo en [demos.config.mjs](../demos.config.mjs) (por ejemplo, `DEMO_PORTFOLIO_MINIMAL`).
3. En las **Build Variables** del Worker `kropy-templates` en Cloudflare, agrega las variables prefijadas que lee `scripts/build-demos.mjs`:
   - `<envPrefix>_API_URL` (Plain, ej. `DEMO_PORTFOLIO_MINIMAL_API_URL=https://api.ikedadev.com`)
   - `<envPrefix>_API_KEY` (Secret, ej. `DEMO_PORTFOLIO_MINIMAL_API_KEY=...`)
   - `<envPrefix>_TENANT_ID` (Plain, opcional pero recomendado)
4. Cuando tanto `<envPrefix>_API_URL` como `<envPrefix>_API_KEY` existen en el entorno, `scripts/build-demos.mjs` las mapea en memoria a `IKEDA_API_URL` / `IKEDA_API_KEY` exclusivamente para el build de esa demo, manteniendo el resto en modo demo local.
5. *(Opcional)* Crea un **Deploy Hook** en el Worker `kropy-templates` y regístralo en ese tenant demo en `portal/web` para refrescar el catálogo automáticamente al editar contenido.
