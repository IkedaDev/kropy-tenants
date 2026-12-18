# Convenciones Cloudflare Workers Static Assets

## 1. Plataforma Obligatoria

- Todos los sitios de `kropy-tenants` se despliegan en **Cloudflare Workers Static Assets** (no Cloudflare Pages clásico).
- La configuración vive en `wrangler.jsonc` con:
  - `"name"` por defecto (ej. `"kropy-site-base"`), sobrescribible por tenant con `--name <worker-name>`.
  - `"compatibility_date"` vigente.
  - `"assets": { "directory": "./dist", "not_found_handling": "404-page" }`.
  - `"observability": { "enabled": true, "traces": { "enabled": true } }`.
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
