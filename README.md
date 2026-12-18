# `kropy-tenants` — Fábrica de Webs Públicas Multi-Tenant (IkedaDev / Kropy)

Monorepo oficial de sitios web públicos y plantillas comerciales del ecosistema **IkedaDev / Kropy**, construido con **Astro**, **TypeScript**, **pnpm workspaces** y **Cloudflare Workers Static Assets**, consumiendo **`@ikedadev/sdk`** desde GitHub Packages.

## Frontera dentro del Ecosistema IkedaDev

| Repositorio | Responsabilidad |
| :--- | :--- |
| **`kropy-tenants`** *(este repo)* | Fábrica de webs públicas, kits compartidos (`@kropy/astro-kit`, `@kropy/ui-blocks`), plantillas comerciales (`templates/`), webs a medida (`apps/`) y catálogo unificado de demos (`kropy-templates`). |
| **`ikedadev-platform`** | Core SaaS: APIs de negocio (`identity-api`, `content-api`, `catalog-api`, `events-api`), portal administrativo (`portal/web`) y SDK público (`@ikedadev/sdk`). |
| **`ikedadev-infra`** | Infraestructura de clusters (K3s / ArgoCD / pipelines de servicios backend). |

---

## Arquitectura del Monorepo

```text
kropy-tenants/
├── packages/
│   ├── astro-kit/              # @kropy/astro-kit — SDK, suspensión, módulos, portafolio, SEO y utilidades (0 env vars, 0 estado global)
│   └── ui-blocks/              # @kropy/ui-blocks — Componentes Astro 100% presentacionales + tokens CSS y temas
├── templates/
│   ├── base/                   # @kropy/site-base — Plantilla corporativa/servicios estándar
│   └── portfolios/
│       └── minimal/            # @kropy/tpl-portfolio-minimal — Plantilla comercial de portafolio (3 presets de tema)
├── apps/                       # Espacio para webs a medida (Fase 2) y futuro Edge SSR apps/edge-engine (Fase 3)
├── scripts/
│   ├── audit-dist.mjs          # Auditoría Zero-Leak en dist/_astro/ y HTML compilado
│   └── build-demos.mjs         # Builder del catálogo unificado dist-demos/
├── demos.config.mjs            # Manifiesto central de demos alojadas en kropy-templates
├── wrangler.demos.jsonc        # Worker único para el catálogo de demos
├── pnpm-workspace.yaml         # Workspaces + bloque catalog: centralizando @ikedadev/sdk
└── docs/                       # Guías operativas, temas, demos, onboarding y escalamiento
```

### Principios clave
- **Cero secretos en cliente (Zero-Leak):** `IKEDA_API_KEY`, `IKEDA_API_URL`, `IKEDA_TENANT_ID` y `GITHUB_TOKEN` nunca llevan prefijo `PUBLIC_` y son auditados automáticamente en cada build.
- **SSG hoy, listo para SSR mañana:** `@kropy/astro-kit` no lee `import.meta.env`/`process.env` ni conserva singletons; toda llamada recibe un `TenantClient` explícito.
- **Ciclo de vida resiliente:** `401`/suspensión activa `<ServiceUnavailable />` con `noindex, nofollow` manteniendo build verde; `403 MODULE_DISABLED` oculta el módulo y elimina sus rutas `[...slug].astro` de `dist/` y `sitemap.xml` sin romper el sitio.
- **0 KB de JS innecesario:** Las plantillas base y de portafolio compilan a HTML + CSS puro.

---

## Inicio Rápido

### Requisitos
- **Node.js** `>= 22.23.4`
- **pnpm** `>= 10` (recomendado `pnpm@11.1.3`)
- Variable de entorno **`GITHUB_TOKEN`** con permiso `read:packages` para descargar `@ikedadev/sdk` desde `https://npm.pkg.github.com` (configurado en `.npmrc`).

### Instalación
```bash
# PowerShell
$env:GITHUB_TOKEN = "ghp_tu_token_con_read_packages"
pnpm install

# Bash / macOS / Linux
export GITHUB_TOKEN="ghp_tu_token_con_read_packages"
pnpm install
```

### Comandos Diarios

| Comando | Propósito |
| :--- | :--- |
| `pnpm dev:base` | Levanta `templates/base` en modo desarrollo (usa fallback demo local si no hay `IKEDA_API_KEY`). |
| `pnpm dev:portfolio-minimal` | Levanta `templates/portfolios/minimal` en modo desarrollo con datos demo locales. |
| `pnpm check` | Ejecuta `tsc --noEmit` en `@kropy/astro-kit` y `astro check` en todas las plantillas. |
| `pnpm test` | Ejecuta la suite unitaria de Vitest en `@kropy/astro-kit`. |
| `pnpm build` | Compila en modo raíz (`/`) todas las plantillas y apps del workspace. |
| `pnpm audit:bundle` | Audita `dist/_astro/` y HTML compilado verificando 0 filtraciones de secretos/helpers server. |
| `pnpm validate` | Ejecuta en cadena `check`, `test`, `build` y `audit:bundle`. |
| `pnpm build:demos` | Compila el catálogo unificado en `dist-demos/` usando `demos.config.mjs` y audita Zero-Leak. |
| `npx wrangler dev --config wrangler.demos.jsonc` | Previsualiza localmente el Worker unificado `kropy-templates` sirviendo `dist-demos/`. |
| `npx wrangler deploy --config wrangler.demos.jsonc --dry-run` | Verifica el empaquetado del Worker unificado sin publicar. |

---

## Índice de Documentación

- **[Temas, Variaciones, Colores y Módulos](docs/theming-and-variations.md)** — Variables de entorno, presets `SITE_THEME`, tokens CSS de `@kropy/ui-blocks`, branding, downgrade de módulos (`403 MODULE_DISABLED`) y estados de suspensión.
- **[Catálogo Unificado de Demos (`kropy-templates`)](docs/demos-catalog.md)** — Cómo funciona `demos.config.mjs`, `scripts/build-demos.mjs`, `SITE_BASE`/`withBase()`, despliegue en Cloudflare Workers y modo demo local vs. conectado al SaaS.
- **[Onboarding de Tenants](docs/onboarding-tenant.md)** — Regla de decisión (`templates/*` vs nueva plantilla vs `apps/*`) y checklist paso a paso en Cloudflare Workers Builds.
- **[Esquema CMS de Portafolios](docs/portfolio-sections-schema.md)** — Contrato de los 6 `section_key` y `fields_schema` para cargar clientes en `portal/web`.
- **[Escalamiento y Roadmap](docs/scaling-and-roadmap.md)** — Cómo escalar plantillas, actualizaciones de `@ikedadev/sdk`, futuros módulos interactivos (`@kropy/commerce-kit`) y transición de Fase 1+2 a Fase 3.
- **[Blueprint Fase 3 — Edge SSR](docs/phase-3-edge-ssr.md)** — Diseño técnico del futuro Worker multi-tenant `apps/edge-engine`.
- **[Webs a Medida (`apps/`)](apps/README.md)** — Convenciones para migrar o crear sitios custom.
