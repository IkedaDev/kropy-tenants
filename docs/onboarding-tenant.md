# Onboarding de un Nuevo Tenant en Cloudflare Workers Static Assets

Esta guía consolida la regla de decisión arquitectónica para elegir el carril adecuado y el checklist paso a paso para dar de alta un cliente real en **Cloudflare Workers Static Assets** (sin Cloudflare Pages clásico).

---

## 1. Regla de Decisión Rápida: ¿Qué Carril Usar?

| Escenario del cliente | Carril recomendado | Por qué |
| :--- | :--- | :--- |
| Encaja en una plantilla existente (`templates/base` o `templates/portfolios/minimal`) cambiando solo contenido, módulos activos o `SITE_THEME`. | **Reutilizar `templates/*` + `--name <worker-name>`** | Cero código nuevo; hereda mejoras, parches de seguridad y actualizaciones de `@ikedadev/sdk` en un rebuild. |
| Pide una nueva estética o vertical comercial vendible a múltiples clientes (ej. portafolio *bento*, restaurante, clínica). | **Crear nueva plantilla en `templates/<categoria>/<estilo>`** | Reutiliza `@kropy/astro-kit` y `@kropy/ui-blocks`, comparte esquema de `site_sections` y se suma a `demos.config.mjs`. |
| Requiere diseño totalmente a medida, rutas únicas, integraciones o BFF propios no generalizables (ej. `anami-masoterapia`, `ikedadev-portfolio`). | **Crear web custom en `apps/<cliente>`** | Aislamiento total de diseño/rutas sin contaminar las plantillas comerciales, manteniendo `@kropy/astro-kit` y `catalog:`. |

---

## 2. Checklist Paso a Paso para Dar de Alta un Cliente Real

### Paso 1 — Provisionar el Tenant en `portal/web`
1. Crea el tenant en `portal/web` y anota su **`IKEDA_TENANT_ID`** (UUID).
2. Habilita los módulos contratados (`site_sections`, `catalog`, `blog`, `gallery`).
3. Si el cliente usa una plantilla de portafolio (`templates/portfolios/*`), carga las 6 `site_sections` siguiendo [docs/portfolio-sections-schema.md](portfolio-sections-schema.md) con `is_structure_locked: true`.
4. Genera una **`IKEDA_API_KEY`** dedicada para el sitio público del tenant.

### Paso 2 — Crear el Worker Individual en Cloudflare Workers Builds
1. En Cloudflare Dashboard → **Workers & Pages** → **Create** → **Import a repository**.
2. Conecta `IkedaDev/kropy-tenants` (rama `main`) y asigna un **Worker name** único por tenant (ej. `kropy-clinica-norte` o `kropy-portfolio-camila-rojas`).
3. Configura Build y Deploy según la plantilla elegida:

#### Opción A — Plantilla Estándar (`templates/base` / `@kropy/site-base`)
| Campo | Valor |
| :--- | :--- |
| **Root directory** | `/` |
| **Build command** | `pnpm install --frozen-lockfile && pnpm --filter @kropy/site-base build && pnpm audit:bundle` |
| **Deploy command** | `npx wrangler deploy --config templates/base/wrangler.jsonc --name <worker-name>` |
| **Build Watch Paths (Include)** | `pnpm-workspace.yaml`, `packages/**`, `templates/base/**` |
| **Build Watch Paths (Exclude)** | `pnpm-lock.yaml`, `apps/**`, `templates/portfolios/**`, `docs/**` |

#### Opción B — Plantilla Anidada (ej. `templates/portfolios/minimal`)
| Campo | Valor |
| :--- | :--- |
| **Root directory** | `/` |
| **Build command** | `pnpm install --frozen-lockfile && pnpm --filter @kropy/tpl-portfolio-minimal build && pnpm audit:bundle` |
| **Deploy command** | `npx wrangler deploy --config templates/portfolios/minimal/wrangler.jsonc --name kropy-portfolio-<slug>` |
| **Build Watch Paths (Include)** | `pnpm-workspace.yaml`, `packages/**`, `templates/portfolios/minimal/**` |
| **Build Watch Paths (Exclude)** | `pnpm-lock.yaml`, `apps/**`, `templates/base/**`, `docs/**` |

> **Nunca** crees un `wrangler.<cliente>.jsonc` por tenant en `templates/`. El flag `--name <worker-name>` sobrescribe el nombre en cada despliegue.
> **Por qué excluir `pnpm-lock.yaml`:** `@ikedadev/sdk` y el toolchain viven en `pnpm-workspace.yaml` (`catalog:`); así actualizar el SDK dispara rebuilds de tenants, mientras que agregar dependencias a una app en `apps/*` solo modifica `pnpm-lock.yaml` sin reconstruir todos los tenants.

### Paso 3 — Configurar Variables y Secretos (Build vs. Runtime, sin prefijo `PUBLIC_`)

Distinguir siempre entre **Build Variables** (usadas durante `pnpm install` y `astro build`) y **Worker Runtime Variables/Secrets** (usadas en ejecución por endpoints SSR con `export const prerender = false`):

#### 3.1 Build Variables (Todas las plantillas)
En **Settings → Build → Variables and secrets**:

| Variable | Tipo | Requerida | Ejemplo / Notas |
| :--- | :--- | :---: | :--- |
| `GITHUB_TOKEN` | Secret | Sí | PAT con `read:packages` para `@ikedadev/sdk`. |
| `IKEDA_API_URL` | Plain | Sí | `https://api.ikedadev.com` |
| `IKEDA_API_KEY` | Secret | Sí | API Key del tenant emitida en `portal/web`. |
| `IKEDA_TENANT_ID` | Plain | Recomendada | UUID del tenant para `getAstroSiteStatus`. |
| `IKEDA_API_MODE` | Plain | No | `monolith` *(default)* o `microservices`. |
| `SITE_THEME` | Plain | No | Ver [docs/theming-and-variations.md](theming-and-variations.md) (`default`, `editorial`, `minimal`, `minimal-light`, `minimal-dark`, `minimal-classic`). |
| `SITE_URL` | Plain | Recomendada | `https://dominio-del-cliente.cl` (habilita `@astrojs/sitemap` y canonicals). |

*(No definas `SITE_BASE`: para clientes reales la web siempre se compila en `'/'`.)*

#### 3.2 Worker Runtime Variables / Secrets (Solo plantillas híbridas con SSR)
En **Settings → Variables and Secrets**:

- **Plantillas 100% estáticas** (`templates/base`, `templates/portfolios/*`): **dejar Runtime vacío** (no copiar secretos de build al runtime del Worker).
- **Plantillas híbridas con endpoints `prerender = false`** (ej. `templates/services/meadow` con `/api/booking/availability` y `/api/offers/quote`, o `apps/anami-masoterapia` con `/api/offers/quote`): configurar obligatoriamente en Runtime:
  - `IKEDA_API_URL` *(Plain o Secret)*
  - `IKEDA_API_KEY` *(Secret — `secret_text`)*

### Paso 4 — Custom Domain y Deploy Hooks
1. **Custom Domain:** En el Worker del tenant → **Settings → Domains & Routes → Add → Custom Domain** → ingresa el dominio del cliente (debe residir en la misma cuenta de Cloudflare del Worker).
2. **Deploy Hooks:** En **Settings → Build → Deploy hooks → Add deploy hook** (rama `main`, nombre ej. `kropy-cms-publish`).
3. Registra la URL del Deploy Hook en `portal/web` para disparar rebuilds automáticos ante:
   - Publicación/edición de secciones, catálogo, blog o galería.
   - Activación o renuncia a módulos (`403 MODULE_DISABLED`).
   - Cambios de estado del tenant (`ACTIVE` ↔ `SUSPENDED` / `MAINTENANCE`).

### Paso 5 — Verificación Post-Despliegue
- [ ] `/` renderiza únicamente las secciones y módulos contratados/publicados (sin enlaces muertos ni placeholders).
- [ ] Una ruta inexistente (`/ruta-inexistente`) responde HTTP `404` con `404.astro`.
- [ ] Cabeceras de seguridad presentes (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`).
- [ ] Prueba de suspensión: ante `SUSPENDED`, el build termina en verde (`exit 0`) y todas las rutas emiten `noindex, nofollow` + `<ServiceUnavailable />` sin exponer motivos de facturación.
