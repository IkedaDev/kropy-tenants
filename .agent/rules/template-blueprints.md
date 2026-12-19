# Regla Obligatoria: Blueprints Tipados por Plantilla (`src/blueprint.ts`)

Esta regla aplica a **todas las plantillas comerciales presentes y futuras** bajo `templates/*` y `templates/*/*`.

## 1. Fuente Única de Verdad (`src/blueprint.ts`)

- Toda plantilla nueva o modificada en `templates/` **DEBE** crear o mantener actualizado su archivo `src/blueprint.ts` exportando `export const blueprint: SiteSectionBlueprint` tipado con `SITE_SECTION_BLUEPRINT_SCHEMA_VERSION` y `SiteSectionBlueprint` desde `@ikedadev/sdk`.
- El blueprint debe declarar todas las `section_key` reales que consume la plantilla, con `fields_schema` completo, `is_structure_locked: true`, `status: 'PUBLISHED'`, `display_order` y `content` de referencia.
- **Cero duplicación:** `src/lib/demo-data.ts` debe derivar sus secciones demo directamente desde `src/blueprint.ts` (aplicando únicamente overrides locales con `withBase('/images/...')` para imágenes de demostración).

## 2. Restricciones de Compatibilidad con `content-api`

- **Claves en `snake_case` obligatorio:** Todo `section_key` y todo `fields_schema[*].key` (incluyendo subcampos dentro de `repeater`) debe cumplir `/^[a-z][a-z0-9_]*$/` (ej. `avatar_url`, `body_html`, `social_links`, nunca `camelCase`).
- **Profundidad máxima 1 en `repeater`:** Ningún campo `type: 'repeater'` puede contener otro `repeater` anidado. Las listas cortas dentro de un `repeater` (ej. `tags`, `skills`) se modelan como `type: 'text'` separado por comas y el extractor debe aceptar tanto `string` como `string[]`.
- **URLs e imágenes válidas:** En `content`, todo campo de tipo `image` o `url` debe ser una URL `https://` válida o `""` (nunca rutas relativas `/images/...`).
- **Anclas y `mailto:`:** Campos de enlace que acepten anclas internas (`#contacto`) o `mailto:` deben declararse con `type: 'text'` en `fields_schema`, no `type: 'url'`.

## 3. Validación y Exportación Obligatoria

- Todo cambio en `templates/` debe pasar `pnpm blueprint:check` (integrado en `pnpm validate` y CI).
- Para generar el JSON portable listo para importar en `portal/web` (Mi Sitio Web):
  ```bash
  pnpm blueprint:export <plantilla> [--out ./ruta.json] [--no-content]
  ```
