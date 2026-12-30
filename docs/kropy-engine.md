# `@kropy/engine` — Motor Orientado a Capacidades

Guía rápida para crear o mantener plantillas (`templates/*`) y sitios semi-custom (`apps/*`) bajo la arquitectura de `@kropy/engine` en Astro 7.

## 1. Piezas del Motor

| Paquete | Rol |
| :--- | :--- |
| `@kropy/astro-kit` | Capa de datos 100% stateless (`resolveTenantCapabilities`, `withBase`, `buildCanonicalThemeVars`, `SiteManifest` en `./manifest`, helper SSR en `./cloudflare`). |
| `@kropy/engine` | Astro Integration (`kropyIntegration()`), `createSiteLoader()`, rutas inyectadas (`/blog`, `/galeria`, `/agendar`, `/404`), endpoints SSR bajo compuerta triple y `<KropySlot />`. |
| `@kropy/ui-blocks` | Bloques Astro estáticos (0 KB JS) + `<KropyDocument>` + contrato canónico de tokens `--kropy-*`. |
| `@kropy/booking-kit` | Isla React 19 de agenda con fallback automático `--bk-*` → `--kropy-*`. |

## 2. Anatomía mínima de un sitio nuevo

1. **`src/blueprint.ts`**: exporta `blueprint: SiteSectionBlueprint` y `manifest: SiteManifest` (`@kropy/astro-kit/manifest`).
2. **`astro.config.mjs`**: registra `kropyIntegration({ manifest, layout: './src/layouts/SiteLayout.astro', siteLoader: './src/lib/ikeda.ts' })`.
3. **`src/lib/ikeda.ts`**: configura `createSiteLoader({ manifest, blueprintSettings, seoDefaults, demoData, demoDetails })`.
4. **`src/layouts/SiteLayout.astro`**: compone `<KropyDocument>` y recibe `{ capabilities, seo }`.
5. **`src/overrides/` (opcional)**: crea solo las vistas editoriales custom necesarias (`BlogIndex.astro`, `BlogPost.astro`, `GalleryIndex.astro`, `GalleryDetail.astro`, `BookingPage.astro`, `NotFound.astro`).
6. **Tokens CSS**: define el contrato canónico `--kropy-color-*`, `--kropy-font-*`, `--kropy-radius-*` para que `@kropy/ui-blocks` y `@kropy/booking-kit` hereden tu marca automáticamente.

## 3. Compuerta Triple para Endpoints SSR

Los endpoints `prerender = false` (`/api/offers/quote`, `/api/booking/availability`) solo se inyectan cuando se cumplen simultáneamente:
1. `manifest.runtime.mode === 'hybrid-worker'`
2. El sitio tiene adapter de servidor (`@astrojs/cloudflare`) configurado
3. `process.env.KROPY_STATIC_DEMO !== '1'` (garantizando builds estáticos limpios en `pnpm build:demos`).

## 4. Exportación para `portal/bff`

```bash
pnpm blueprint:check      # Valida blueprint + manifest en todos los proyectos
pnpm manifest:export      # Genera blueprints/catalog.manifest.json
```
