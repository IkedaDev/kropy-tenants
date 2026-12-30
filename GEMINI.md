# GEMINI.md — Memoria Ejecutiva de `kropy-tenants`

Monorepo oficial de webs públicas multi-tenant de **IkedaDev / Kropy** construido con **Astro**, **TypeScript**, **pnpm workspaces** y **Cloudflare Workers Static Assets**, consumiendo `@ikedadev/sdk` desde GitHub Packages.

## Estructura del Monorepo

- `packages/astro-kit` (`@kropy/astro-kit`): Capa de datos, SDK, suspensión, capacidades (`TenantCapabilities` / `resolveTenantCapabilities`), esquemas de `SiteManifest` (`@kropy/astro-kit/manifest`), SEO (`@kropy/astro-kit/seo-schema`), helper server-only de runtime Cloudflare (`@kropy/astro-kit/cloudflare`) y utilidades (`withBase`, `sanitizeSafeUrl`). **100% agnóstica a SSG/SSR y libre de estado global.**
- `packages/engine` (`@kropy/engine`): Astro 7 Integration (`kropyIntegration()`), `createSiteLoader()`, inyección declarativa de rutas opcionales (`/blog`, `/galeria`, `/agendar`, `/404`) y endpoints SSR bajo compuerta triple (`hybrid-worker && adapter && KROPY_STATIC_DEMO !== '1'`), `<KropySlot />` (0 KB JS) y *shadowing* por convención en `src/overrides/`.
- `packages/ui-blocks` (`@kropy/ui-blocks`): Componentes Astro 100% presentacionales (0 KB JS) + `<KropyDocument>` + contrato canónico de tokens CSS (`--kropy-*`).
- `packages/booking-kit` (`@kropy/booking-kit`): Kit interactivo React 19 de agenda y cotización, con fallback automático de `--bk-*` hacia los tokens canónicos `--kropy-*`.
- `templates/base` (`@kropy/site-base`) y `templates/<categoria>/<estilo>`: Plantillas comerciales (`tier: 'template'`), niveladas en Astro 7 y conducidas por `@kropy/engine`.
- `apps/`: Webs semi-custom (`tier: 'semi-custom'` bajo *Contract-Driven Shell*) y Enterprise (`tier: 'enterprise'`, ej. `apps/anami-masoterapia` con BFF B2C propio en Astro 7) + futuro `apps/edge-engine` SSR (Fase 3).
- `scripts/audit-dist.mjs`: Auditoría Zero-Leak de bundles compilados (descubre 1 y 2 niveles bajo `templates/` y `apps/`).

## Invariantes Críticos

1. **Cero env vars y cero estado global en `@kropy/astro-kit`:** Toda función recibe `TenantClient` por parámetro. Solo la capa app (`src/lib/ikeda.ts` hoy; middleware SSR mañana) lee env vars.
2. **`@kropy/ui-blocks` sin I/O:** Cero `fetch`, cero imports del SDK, cero estilos inline hardcodeados.
3. **Ciclo de Vida de Módulos y Downgrade Resiliente (`.agent/rules/template-lifecycle.md`):**
   - `401` / `suspended === true` activa `<ServiceUnavailable />`; `403 MODULE_DISABLED` mantiene el sitio `ACTIVE` y oculta el módulo sin romper el build.
   - Rutas opcionales (`/blog`, `/galeria`) **siempre** usan `[...slug].astro` (nunca `index.astro` fijo) para retornar `[]` en `getStaticPaths()` y evitar rutas huérfanas en `dist/` y `sitemap.xml`.
   - Navegación, footer y layout se auto-adaptan a los módulos/secciones activos sin placeholders ni enlaces muertos; la reactivación restaura todo en el siguiente rebuild.
4. **Contratos aditivos y frontera interactiva:** Toda evolución en `@kropy/astro-kit` y `@kropy/ui-blocks` es aditiva/opcional. Futuros módulos con estado cliente/escritura (carrito, reservas) serán islas opt-in o paquetes dedicados (ej. `@kropy/commerce-kit`) contra `PUBLIC_API_URL`, jamás con `IKEDA_API_KEY`, manteniendo 0 KB JS extra en sitios que no los activen.
5. **Seguridad P0:** `IKEDA_API_URL`, `IKEDA_API_KEY`, `IKEDA_TENANT_ID`, `GITHUB_TOKEN` nunca usan prefijo `PUBLIC_`. URLs validadas con `sanitizeSafeUrl`. Imágenes remotas con `referrerpolicy="no-referrer"`.
6. **Suspensión con Build Verde:** Ante `suspended === true` (`MAINTENANCE` vs mensaje neutro "Sitio web fuera de servicio"), `BaseLayout` emite `noindex, nofollow` + `<ServiceUnavailable />`, `404.astro` usa `BaseLayout`, y todos los loaders/`getStaticPaths` devuelven colecciones vacías sin fallar.
7. **Catálogo pnpm:** `@ikedadev/sdk` se fija en `pnpm-workspace.yaml` (`catalog:`) para que Workers Watch Paths observe `pnpm-workspace.yaml` sin observar `pnpm-lock.yaml`.
8. **Activos visuales reales en demos:** Prohibido usar URLs de imagen ficticias/rotas (`cdn.example.com`) en plantillas o `demo-data.ts`; toda imagen necesaria en demos debe generarse con IA y guardarse en `public/images/`.
9. **Design Skills y `DESIGN.md` por sitio (`.agent/rules/design-skills.md`):**
   - La configuración local de `taste-skill` e `impeccable-skill` vive en `.agents/skills/{taste-skill,impeccable-skill}/config.md` (prohibido crear `SKILL.md` locales o modificar skills globales).
   - Antes de diseñar o refactorizar UI en cualquier proyecto de `templates/*` o `apps/*`, **leer obligatoriamente su `DESIGN.md` local** (y crearlo antes de maquetar toda nueva plantilla o app custom).

## Comandos Clave

- `pnpm dev:base` — Desarrollo local de `templates/base`.
- `pnpm dev:portfolio-minimal` — Desarrollo local de `templates/portfolios/minimal`.
- `pnpm --filter @kropy/anami-masoterapia build` — Build estático de `apps/anami-masoterapia` (Worker `anami-web`).
- `pnpm blueprint:export <sitio-o-plantilla>` — Exporta `blueprints/<template>.blueprint.json` listo para importar en `portal/web` para cualquier proyecto en `templates/` o `apps/` (admite `--out`, `--no-content` y `--all`).
- `pnpm blueprint:check` — Valida `blueprint` y `manifest` (`SiteManifest`) en `src/blueprint.ts` en todas las plantillas de `templates/` y apps de `apps/`.
- `pnpm manifest:export` — Genera `blueprints/catalog.manifest.json` consolidando todos los `SiteManifest` del monorepo para aprovisionamiento automatizado en `portal/bff`.
- `pnpm check` — TypeScript + `astro check` en todo el workspace.
- `pnpm test` — Tests unitarios en el workspace (`@kropy/astro-kit` y `@kropy/anami-masoterapia`).
- `pnpm build` — Build estático de todos los sitios.
- `pnpm audit:bundle` — Verifica Zero-Leak en `dist/_astro/` y HTML compilado.
- `pnpm validate` — Ejecuta los 5 pasos anteriores en cadena.

## Referencias

- Reglas detalladas: `.agent/rules/architecture.md`, `.agent/rules/security-and-sdk.md`, `.agent/rules/cloudflare-workers.md`, `.agent/rules/cloudflare-cost-guardrails.md`, `.agent/rules/template-lifecycle.md`, `.agent/rules/template-blueprints.md`, `.agent/rules/design-skills.md`.
- Onboarding de tenants: `docs/onboarding-tenant.md`.
- Esquema CMS portafolios: `docs/portfolio-sections-schema.md`.
- Blueprint Fase 3 SSR: `docs/phase-3-edge-ssr.md`.
- Arquitectura Cloudflare (fuente de verdad multi-cuenta): `ikedadev-infra/docs/cloudflare-architecture.md`.
