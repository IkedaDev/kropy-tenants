# Convenciones Cloudflare Workers Static Assets

## 1. Plataforma Obligatoria (`wrangler.jsonc` vs `cloudflare.config.ts`)

- Todos los sitios de `kropy-tenants` se despliegan en **Cloudflare Workers** (no Cloudflare Pages clásico), manteniendo **una sola fuente de verdad por proyecto**:
  - **Sitios `static-only`** (`templates/base`, `templates/portfolios/*`, `wrangler.demos.jsonc`): usan `wrangler.jsonc` + `wrangler deploy --config <path>/wrangler.jsonc --name <worker-name>`.
  - **Sitios `hybrid-worker` con `@astrojs/cloudflare@^15`** (`templates/services/meadow`, `apps/anami-masoterapia`): usan `cloudflare.config.ts` (sin `wrangler.jsonc`) + `session: false` en `astro.config.mjs` (prohibido el binding auto-generado `SESSION` KV, validado por `scripts/audit-dist.mjs`) + `cf deploy --prebuilt --no-provision --force`, con `CLOUDFLARE_WORKER_NAME` obligatorio en CI (*fail-closed*).
- Observabilidad con control de costos obligatorio (ver `.agent/rules/cloudflare-cost-guardrails.md`): `"enabled": true`, `"head_sampling_rate": 0.1`, `"logs": { "enabled": true, "head_sampling_rate": 0.1, "persist": true, "invocation_logs": false }`, `"traces": { "enabled": false }`.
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
