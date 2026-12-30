# Convenciones Cloudflare Workers Static Assets

## 1. Plataforma Obligatoria

- Todos los sitios de `kropy-tenants` se despliegan en **Cloudflare Workers Static Assets** (no Cloudflare Pages clásico).
- La configuración vive en `wrangler.jsonc` con:
  - `"name"` por defecto (ej. `"kropy-site-base"`), sobrescribible por tenant con `--name <worker-name>`.
  - `"compatibility_date"` vigente.
  - `"assets": { "directory": "./dist", "not_found_handling": "404-page" }`.
  - `"preview_urls": false` (y `"workers_dev": false` en Workers que ya tengan dominio propio en producción; mantener `workers_dev` habilitado en `wrangler.demos.jsonc`, `templates/*` y sitios en desarrollo sin dominio propio).
  - `"observability"` con control de costos obligatorio (ver `.agent/rules/cloudflare-cost-guardrails.md`): `"enabled": true`, `"head_sampling_rate": 0.1`, `"logs": { "enabled": true, "head_sampling_rate": 0.1, "persist": true, "invocation_logs": false }`, `"traces": { "enabled": false }`.
- Cabeceras de seguridad básicas en `public/_headers` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`).

## 2. Despliegue Multi-Tenant con `--name`

- Comando de despliegue estándar desde la raíz del monorepo para `templates/base`:
  ```bash
  npx wrangler deploy --config templates/base/wrangler.jsonc --name <worker-name>
  ```
- Comando de despliegue para plantillas anidadas por categoría (ej. `templates/portfolios/minimal`):
  ```bash
  pnpm --filter @kropy/tpl-portfolio-minimal build
  npx wrangler deploy --config templates/portfolios/minimal/wrangler.jsonc --name kropy-portfolio-<slug>
  ```
- Nunca crear archivos `wrangler.<tenant>.jsonc` por cliente dentro de `templates/`.

## 3. Catálogo pnpm y Build Watch Paths

- La versión de `@ikedadev/sdk` y del toolchain se centraliza en `pnpm-workspace.yaml` bajo `catalog:` y se consume como `"catalog:"` en los `package.json`.
- En Cloudflare Workers Builds, configurar **Build Watch Paths** observando únicamente los directorios relevantes para la plantilla elegida:
  - Para `templates/base`: `pnpm-workspace.yaml`, `packages/**`, `templates/base/**`
  - Para `templates/portfolios/minimal`: `pnpm-workspace.yaml`, `packages/**`, `templates/portfolios/minimal/**`
- **NO** incluir `pnpm-lock.yaml` en los Build Watch Paths para evitar rebuilds masivos de todos los tenants cuando se modifica otra plantilla o una app en `apps/*`.

## 4. Higiene de Variables: `static-only` vs. `hybrid-worker`

- **Sitios `static-only`** (`templates/base`, `templates/portfolios/*`, `kropy-templates`): **cero** variables o secretos en Worker Runtime (`manifest.runtime.runtime_secrets: []`). Todas las variables (`GITHUB_TOKEN`, `IKEDA_API_URL`, `IKEDA_API_KEY`, etc.) viven exclusivamente en **Workers Builds → Variables and secrets**.
- **Sitios `hybrid-worker` con endpoints `prerender = false`** (`templates/services/meadow`, `apps/anami-masoterapia`): configurar en **Worker Runtime** únicamente las credenciales declaradas en `manifest.runtime.runtime_secrets` (`IKEDA_API_URL` e `IKEDA_API_KEY` como `secret_text`), leídas mediante `@kropy/astro-kit/cloudflare` (`cloudflare:workers`), manteniendo `GITHUB_TOKEN` exclusivamente en Build. Durante `pnpm build:demos`, `KROPY_STATIC_DEMO=1` omite automáticamente los endpoints SSR en sitios gestionados por `@kropy/engine`.
