# Arquitectura del Monorepo `kropy-tenants`

## 1. Clasificación Formal de Sitios y Carriles de Ejecución

- **Estándar (`tier: 'template'` en `templates/*` y `templates/*/*`):** 100% conducidas por `@kropy/engine` (`kropyIntegration()`, `createSiteLoader()`, `<KropyDocument>`, `src/overrides/`). Niveladas en Astro 7 (`catalog:`).
- **Semi-custom (`tier: 'semi-custom'` en `apps/*`):** Portada y layout propios bajo *Contract-Driven Shell*: tokens canónicos `--kropy-*`, puntos de montaje `<KropySlot name="..." />`, rutas de módulos inyectadas por `kropyIntegration()`, y escape hatch en `src/overrides/`.
- **Enterprise (`tier: 'enterprise'` en `apps/*`, ej. `apps/anami-masoterapia`):** Mantiene su BFF privado y rutas propias (ej. Customer Auth B2C), adoptando Astro 7 (`catalog:`), `@kropy/astro-kit/cloudflare`, tokens canónicos `--kropy-*` y `export const manifest: SiteManifest`.
- **Fase 3 (`apps/edge-engine` — futuro, no implementar aún):** Worker SSR multi-tenant que resolverá tenants por `Host` + Cloudflare KV reutilizando `resolveTenantCapabilities()` de `@kropy/astro-kit` sin estado global.

## 2. Inyección Estricta de Dependencias en `@kropy/astro-kit` (Clave para Fase 3)

- **PROHIBIDO** leer `import.meta.env.*` o `process.env.*` dentro de `packages/astro-kit/`.
- **PROHIBIDO** declarar singletons, cachés globales o estado mutable a nivel de módulo (`let`, `Map`, `WeakMap` global) en `packages/astro-kit/`.
- Toda función de datos recibe un `TenantClient` (o `TenantRuntimeContext`) explícito por parámetro. Solo la capa de aplicación (`templates/base/src/lib/ikeda.ts` hoy; middleware por request en Fase 3 mañana) lee variables de entorno e instancia el cliente.

## 3. `@kropy/ui-blocks` 100% Presentacional

- Los componentes `.astro` en `packages/ui-blocks/` nunca hacen `fetch` ni importan `@ikedadev/sdk`.
- Reciben exclusivamente props tipadas y utilizan CSS Custom Properties (`styles/tokens.css`) para temas y branding sin duplicar markup.
- Cero estilos inline hardcodeados; soporte responsive desde `375px` y HTML semántico accesible.

## 4. Renderizado 100% Condicional y Contratos Aditivos

- Toda sección o ruta de módulo en `templates/base` (catálogo, blog, galería y futuros módulos como ofertas o carrito) debe **ocultarse limpiamente (incluyendo sus enlaces en la navegación)** cuando el módulo esté inactivo (`403 MODULE_DISABLED`) o sin datos publicados.
- Todo cambio o propiedad nueva en `@kropy/astro-kit` y `@kropy/ui-blocks` debe ser **siempre aditiva y opcional** (nunca romper firmas existentes ni exigir props nuevas obligatorias) para garantizar compatibilidad hacia atrás con las webs a medida en `apps/*`.

## 5. Frontera para Futuros Módulos Interactivos (Ej. Carrito / Reservas)

- Cualquier módulo futuro que requiera estado cliente o mutaciones/escritura (carrito de compras, reservas, formularios transaccionales) debe implementarse como **isla interactiva opt-in** o en un **paquete opcional dedicado** (por ejemplo, `@kropy/commerce-kit`).
- Dichas islas deben comunicarse exclusivamente con un **BFF público** configurado vía `PUBLIC_API_URL` (con CORS/rate-limiting/tokens de sesión propios), **jamás** usando `IKEDA_API_KEY` ni importando `@kropy/astro-kit`.
- Los sitios que no activen módulos interactivos deben mantener **0 KB de JavaScript cliente extra**.

## 6. Activos Visuales Reales en Demos y Plantillas (Cero URLs Placeholder Rotas)

- **PROHIBIDO** usar URLs ficticias o rotas (ej. `https://cdn.example.com/...`, `https://example.com/.../img.webp`) en `demo-data.ts` ni en componentes o páginas de `templates/*` / `templates/*/*`.
- Siempre que una plantilla o dataset de demostración necesite imágenes (avatares, portadas de proyectos, servicios, blog o galería), se deben **generar con IA** y almacenar como archivos locales en `public/images/<nombre>.png` (o `.webp`), referenciándolos con rutas root-relative (`/images/<nombre>.png`) para garantizar que las vistas previas locales y comerciales rendericen imágenes reales y funcionales.
- Las URLs ficticias solo se permiten dentro de unit tests mockeados (`packages/astro-kit/tests/*.test.ts`) donde no existe renderizado visual ni carga real de red.
