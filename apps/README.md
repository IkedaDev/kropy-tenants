# `apps/` — Webs a Medida (Fase 2) y Futuro Edge SSR (Fase 3)

Este directorio aloja sitios públicos que requieren diseño, rutas o BFF propios y no encajan en la plantilla estándar (`templates/base`), manteniendo el mismo kit del SDK (`@kropy/astro-kit` + `@kropy/ui-blocks`).

## Sitios Migrados (Fase 2)

- `apps/anami-masoterapia` (`@kropy/anami-masoterapia`): Web pública custom de Anami Masoterapia (`temucomasajes.cl`) conectada a `ikedadev-platform` (`@ikedadev/sdk`) y `anami-backend` (`AnamiCalendar`), desplegada en el Worker `anami-web` (cuenta Cloudflare `Temuco Masajes`).
  - Build: `pnpm --filter @kropy/anami-masoterapia build`
  - Dev: `pnpm --filter @kropy/anami-masoterapia dev`

## Próximos Candidatos de Migración (Fase 2)

- `apps/ikedadev-portfolio`

## Cómo agregar una web a medida

1. Crea una carpeta bajo `apps/<nombre-sitio>/` con su propio `package.json` (`"@kropy/<nombre-sitio>"`).
2. Declara las dependencias compartidas usando el catálogo y el workspace:
   ```json
   {
     "dependencies": {
       "@ikedadev/sdk": "catalog:",
       "@kropy/astro-kit": "workspace:*",
       "@kropy/ui-blocks": "workspace:*",
       "astro": "catalog:"
     }
   }
   ```
3. Centraliza la lectura de variables de entorno (`IKEDA_API_URL`, `IKEDA_API_KEY`, `IKEDA_TENANT_ID`) en un único archivo `src/lib/ikeda.ts` del sitio (nunca dentro de `packages/astro-kit`).
4. Crea `src/blueprint.ts` cumpliendo `.agent/rules/template-blueprints.md` (todas las `section_key` reales con `is_structure_locked: true` y bloque `settings` con las 5 claves SEO obligatorias vía `@kropy/astro-kit/seo-schema`).
5. Configura `wrangler.jsonc` para **Cloudflare Workers Static Assets** con `assets.not_found_handling: "404-page"`.
6. Respeta el flujo de suspensión (`BaseLayout` + `resolveSiteStatus` + `404.astro`) y ejecuta `pnpm validate` en la raíz antes de hacer merge.

## Regla de Compatibilidad

Todo cambio futuro en `@kropy/astro-kit` o `@kropy/ui-blocks` debe ser **aditivo y opcional** para no romper los sitios que vivan en `apps/*`.
