# Onboarding de un Nuevo Tenant en Cloudflare Workers Static Assets

Esta guía describe paso a paso cómo dar de alta un nuevo sitio público usando la plantilla oficial `templates/base` (`@kropy/site-base`) en **Cloudflare Workers Static Assets** (sin Cloudflare Pages clásico).

---

## 1. Crear el Proyecto en Cloudflare Workers & Pages

1. Ingresa al dashboard de Cloudflare → **Workers & Pages** → **Create** → **Import a repository** (Workers Builds).
2. Conecta el repositorio `kropy-tenants` y selecciona la rama `main`.
3. Asigna el **Project / Worker name** único del tenant (ej. `kropy-clinica-norte`).

## 2. Configuración de Build y Deploy

### Opción A — Plantilla Estándar (`templates/base` / `@kropy/site-base`)

| Campo en Cloudflare Workers Builds | Valor |
| :--- | :--- |
| **Root directory** | `/` (raíz del monorepo) |
| **Build command** | `pnpm install --frozen-lockfile && pnpm --filter @kropy/site-base build && pnpm audit:bundle` |
| **Deploy command** | `npx wrangler deploy --config templates/base/wrangler.jsonc --name <worker-name>` |
| **Non-production branch deploy command** (opcional) | `npx wrangler versions upload --config templates/base/wrangler.jsonc --name <worker-name>` |

### Opción B — Plantillas Agrupadas por Categoría (ej. `templates/portfolios/minimal`)

| Campo en Cloudflare Workers Builds | Valor |
| :--- | :--- |
| **Root directory** | `/` (raíz del monorepo) |
| **Build command** | `pnpm install --frozen-lockfile && pnpm --filter @kropy/tpl-portfolio-minimal build && pnpm audit:bundle` |
| **Deploy command** | `npx wrangler deploy --config templates/portfolios/minimal/wrangler.jsonc --name kropy-portfolio-<slug>` |
| **Build Watch Paths (Include)** | `templates/portfolios/minimal/**`, `packages/**`, `pnpm-workspace.yaml` |
| **Build Watch Paths (Exclude)** | `pnpm-lock.yaml`, `apps/**`, `templates/base/**`, `docs/**` |

> Reemplaza `<worker-name>` / `<slug>` por el nombre único del Worker del tenant (ej. `kropy-clinica-norte` o `kropy-portfolio-camila-rojas`). No es necesario crear un `wrangler.jsonc` por cliente.

## 3. Build Variables (Secretos y Configuración)

Configura estas variables en **Settings → Build → Variables and secrets** (todas como **Build Variables**, **sin prefijo `PUBLIC_`**):

| Variable | Tipo | Requerida | Descripción |
| :--- | :--- | :---: | :--- |
| `GITHUB_TOKEN` | Secret | Sí | PAT con permiso `read:packages` para instalar `@ikedadev/sdk` desde GitHub Packages. |
| `IKEDA_API_URL` | Plain / Secret | Sí | URL base del API de Kropy / IkedaDev (ej. `https://api.ikedadev.com`). |
| `IKEDA_API_KEY` | Secret | Sí | API Key del tenant emitida por el panel administrativo. |
| `IKEDA_TENANT_ID` | Plain | Recomendado | UUID o identificador del tenant (usado en `getAstroSiteStatus` y scoping). |
| `IKEDA_API_MODE` | Plain | No | `'monolith'` (default) o `'microservices'`. |
| `SITE_THEME` | Plain | No | `'default'`, `'editorial'` o `'minimal'`. |
| `SITE_URL` | Plain | Recomendado | Dominio público canónico con `https://` (habilita `@astrojs/sitemap` y canonicals). |

## 4. Build Watch Paths (Crítico para Monorepo)

En **Settings → Build → Build Watch Paths**, configura exactamente las rutas que deben disparar rebuilds de la plantilla estándar:

**Include paths:**
```text
pnpm-workspace.yaml
packages/astro-kit/**
packages/ui-blocks/**
templates/base/**
```

**Exclude paths (o simplemente NO incluir):**
```text
pnpm-lock.yaml
apps/**
docs/**
```

> **¿Por qué excluir `pnpm-lock.yaml`?** Al mantener `@ikedadev/sdk` y el toolchain centralizados en `pnpm-workspace.yaml` bajo `catalog:`, actualizar el SDK modifica `pnpm-workspace.yaml` y dispara el rebuild de todos los tenants, mientras que agregar dependencias en una web a medida bajo `apps/*` solo toca `pnpm-lock.yaml` y evita rebuilds innecesarios.

## 5. Deploy Hooks (Rebuilds por Cambio de Contenido o Suspensión)

1. En el Worker del tenant → **Settings → Build → Deploy hooks** → **Add deploy hook**.
2. Nómbralo `kropy-cms-publish` apuntando a la rama `main`.
3. Registra la URL del webhook en el panel de Kropy para disparar builds automáticos cuando:
   - El tenant publica/edita secciones, catálogo, blog o galería.
   - El estado del tenant cambia a `SUSPENDED` (`MAINTENANCE` / `BILLING` / `ADMIN`) o vuelve a `ACTIVE`.

## 6. Verificación Post-Despliegue

1. Verifica que `/` renderice solo los módulos activos del tenant.
2. Verifica que una ruta inexistente (`/ruta-que-no-existe`) devuelva HTTP `404` con la vista `404.astro`.
3. Verifica cabeceras HTTP (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`).
4. Prueba en staging/preview el estado `SUSPENDED`: el build debe terminar en verde (exit code `0`) y todas las rutas deben renderizar `noindex, nofollow` + `<ServiceUnavailable />`.
