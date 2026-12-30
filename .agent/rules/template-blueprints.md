# Regla Obligatoria: Blueprints Tipados por Sitio y Plantilla (`src/blueprint.ts`)

Esta regla aplica a **todas las plantillas comerciales y webs a medida presentes y futuras** bajo `templates/*`, `templates/*/*` y `apps/*`.

## 1. Fuente Única de Verdad (`src/blueprint.ts`)

- Toda plantilla en `templates/` y toda web a medida en `apps/` **DEBE** crear y mantener actualizado su archivo `src/blueprint.ts` exportando `export const blueprint: SiteSectionBlueprint` tipado con `SITE_SECTION_BLUEPRINT_SCHEMA_VERSION` y `SiteSectionBlueprint` desde `@ikedadev/sdk`.
- El blueprint debe declarar todas las `section_key` reales que consume el sitio, con `fields_schema` completo, `is_structure_locked: true` (verificado por `pnpm blueprint:check`), `status: 'PUBLISHED'`, `display_order` y `content` de referencia.
- **Cero duplicación en `templates/`:** En `templates/*` y `templates/*/*`, `src/lib/demo-data.ts` debe derivar sus secciones demo directamente desde `src/blueprint.ts` (aplicando únicamente overrides locales con `withBase('/images/...')` para imágenes de demostración). En `apps/*`, se puede derivar desde `src/blueprint.ts` o mantener `src/blueprint.ts` sincronizado 1:1 con los fallbacks locales (`src/utils/data.ts` / `src/lib/ikeda.ts`) para evitar acoplamientos innecesarios en código cliente.

## 2. Restricciones de Compatibilidad con `content-api`

- **Claves en `snake_case` obligatorio:** Todo `section_key` y todo `fields_schema[*].key` (incluyendo subcampos dentro de `repeater`) debe cumplir `/^[a-z][a-z0-9_]*$/` (ej. `avatar_url`, `body_html`, `social_links`, nunca `camelCase`).
- **Profundidad máxima 1 en `repeater`:** Ningún campo `type: 'repeater'` puede contener otro `repeater` anidado. Las listas cortas dentro de un `repeater` (ej. `tags`, `skills`) se modelan como `type: 'text'` separado por comas y el extractor debe aceptar tanto `string` como `string[]`.
- **URLs e imágenes válidas:** En `content`, todo campo de tipo `image` o `url` debe ser una URL `https://` válida o `""` (nunca rutas relativas `/images/...`).
- **Anclas y `mailto:`:** Campos de enlace que acepten anclas internas (`#contacto`) o `mailto:` deben declararse con `type: 'text'` en `fields_schema`, no `type: 'url'`.

## 3. Configuración Visual y de Sitio (`settings` / `site_settings`) Obligatoria

- Todo proyecto en `templates/` y `apps/` **DEBE** incluir el bloque `settings` (`SiteSettingsBlueprint`) en su `src/blueprint.ts` con:
  - `template_id` (ej. `"base"`, `"portfolio/minimal"`, `"anami-masoterapia"`), `schema_version: 1`, `schema` (`SiteSettingFieldDefinition[]` con claves `snake_case`) y `values` iniciales.
  - En campos `settings` de tipo `image` o `url` (como `favicon_url`), omitir `default` y `values.<key>` (o usar `null`), **nunca** `""`, para compatibilidad estricta con `content-api`.
  - En `apps/*` con sistema de estilos propio que aún no consuman settings visuales (`theme_preset`, `primary_color`), **no inventar settings visuales muertos**: basta con declarar el grupo obligatorio `"SEO"` (sección 4).
- Toda plantilla en `templates/` (y cualquier app en `apps/*` que adopte settings visuales) debe consumir `fetchSiteSettings`, `resolveSiteSettings` y `buildSafeCssVarsRule` desde `@kropy/astro-kit` (cacheando la llamada por build únicamente en `src/lib/ikeda.ts` del sitio, nunca dentro de `@kropy/astro-kit`).
- **Precedencia obligatoria:** `site_settings.values` (API) → env var legacy (ej. `SITE_THEME`) → `default` del Blueprint local. En modo demo sin `IKEDA_API_KEY` no debe ejecutarse ningún request HTTP.
- **Sanitización anti-CSS injection:** Toda CSS Custom Property inyectada en `<style>` debe pasar por `buildSafeCssVarsRule(...)` (usando `:root, :root[data-theme], :root[data-color-mode]` para vencer especificidad de presets) y omitirse cuando el sitio esté suspendido.

## 4. Configuración de SEO Global Obligatoria (Grupo `"SEO"`)

- Toda plantilla y app presente y futura en `templates/` y `apps/` **DEBE** declarar el grupo `"SEO"` en `settings.schema` y `settings.values` de su `src/blueprint.ts` utilizando exclusivamente los helpers compartidos de `@kropy/astro-kit` (`createSeoSettingsSchema(defaults)` y `createSeoSettingsValues(defaults)`). Esto garantiza las 5 claves estándar (`seo_site_name`, `seo_default_title`, `seo_default_description`, `seo_og_image_url`, `seo_robots_noindex`) requeridas por la tarjeta adaptativa *"Vista previa en buscadores"* de `portal/web`:
  - `seo_site_name`: `type: 'text'`, `group: 'SEO'`, `max_length: 80`.
  - `seo_default_title`: `type: 'text'`, `group: 'SEO'`, `max_length: 65`.
  - `seo_default_description`: `type: 'textarea'`, `group: 'SEO'`, `max_length: 160`.
  - `seo_og_image_url`: `type: 'image'`, `group: 'SEO'`, `media_context: 'branding'`, `default: null` (**nunca `""`**).
  - `seo_robots_noindex`: `type: 'boolean'`, `group: 'SEO'`, `default: false`.
- Cada plantilla debe extraer `globalSeo` mediante `extractGlobalSeoSettings(...)` en `src/lib/ikeda.ts` y resolver los metadatos de cada página con `resolveSiteSeo(...)`, pasándolos a `<SeoHead>` de `@kropy/ui-blocks` (vía `BaseLayout` o el layout propio de la plantilla).
- **Jerarquía estricta de precedencia SEO:**
  1. `siteStatus.suspended === true` → fuerza `<meta name="robots" content="noindex, nofollow" />` y título neutro sin metadatos de negocio.
  2. SEO específico de ruta/entidad (`article.seo` en `/blog/[...slug]`, `gallery.seo` en `/galeria/[...slug]`, `noindex: true` en `404.astro`).
  3. SEO global del tenant (`site_settings.values`). Para `robots`, se aplica `Boolean(routeNoindex || globalSeo.robotsNoindex)` para que un `noindex` global proteja todo el sitio.
  4. Defaults del Blueprint local (modo demo sin `IKEDA_API_KEY` o campos aún no guardados).

## 5. Manifiesto de Capacidades (`export const manifest: SiteManifest`) y Validación Obligatoria

- Todo `src/blueprint.ts` en `templates/` y `apps/` **DEBE** exportar además `export const manifest: SiteManifest` (importado desde `@kropy/astro-kit/manifest`), declarando `tier` (`template` | `semi-custom` | `enterprise`), `runtime.mode` (`static-only` | `hybrid-worker`), `modules.supported`, `modules.inject_routes`, `slots` y `themes`.
- Todo cambio en `templates/` o `apps/` debe pasar `pnpm blueprint:check` (integrado en `pnpm validate` y CI), que valida `sections`, `settings` y `manifest` en ambos directorios.
- Para generar el JSON portable listo para importar en `portal/web` (Mi Sitio Web) o el catálogo de manifiestos para `portal/bff`:
  ```bash
  pnpm blueprint:export <nombre-o-ruta> [--out ./ruta.json] [--no-content]
  pnpm blueprint:export --all [--no-content]
  pnpm manifest:export
  ```
  Acepta nombre corto (`minimal`, `anami-masoterapia`), ruta relativa (`templates/portfolios/minimal`, `apps/anami-masoterapia`), nombre de paquete o `blueprint.template`, fallando con error claro ante cualquier ambigüedad.
