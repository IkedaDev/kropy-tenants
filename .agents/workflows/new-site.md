---
description: Crear plantilla, app custom de cliente y/o configurar su Worker en Cloudflare
---

Actúa como un **Principal Astro, Monorepo & Cloudflare Workers Architect** trabajando dentro del repositorio **`kropy-tenants`**.

---

### FICHA DE LA TAREA (Rellenar antes de enviar)
- **Tipo de tarea:** `[TEMPLATE | APP_CUSTOM | SOLO_CLOUDFLARE]`
- **Modo de ejecución:** `[static-only | hybrid-worker]`
- **Nombre del proyecto / slug:** `<ej: restaurant-bistro | clinica-sur>`
- **Ruta en el monorepo:** `<templates/<categoria>/<estilo> | apps/<cliente>>`
- **Nombre del paquete (`package.json`):** `<@kropy/tpl-... | @kropy/...>`
- **Módulos activos/soportados (usar SOLO claves canónicas):** `[site_sections, catalog, blog, gallery, offers, bookings, events, media, customer_auth]`
- **Temas CSS (solo si es TEMPLATE):** `<ej: bistro-light, bistro-dark>`
- **Configurar Cloudflare ahora:** `[SI_CON_MCP | SOLO_TABLA_MANUAL | NO]`
- **Cuenta de Cloudflare destino (si aplica):** `<Nombre o Account ID del cliente — NUNCA ikedadev-platform para sitios custom>`
- **Nombre del Worker en Cloudflare:** `<ej: clinica-sur-web>`
- **Dominio propio (si aplica):** `<ej: clinicasur.cl (con redirect 301 desde www)>`
- **Requerimientos de diseño / negocio:**
  <Describe aquí secciones, estilo visual, integraciones SSR como /api/offers/quote o agenda, y referencias>

---

### CARGA DE CONTEXTO (Mínimo consumo de tokens)
1. Lee únicamente `GEMINI.md`, `.agent/rules/*` y `pnpm-workspace.yaml`.
2. Lee además solo los archivos estrictamente necesarios para la ficha anterior (por ejemplo `demos.config.mjs` si es `TEMPLATE`, o `apps/anami-masoterapia` / `templates/services/meadow` como referencia de `hybrid-worker`).
3. **NO escanees todo el repositorio** ni modifiques código todavía.

---

### FASE 0 OBLIGATORIA (SOLO LECTURA — ESPERAR MI CONFIRMACIÓN)
Antes de crear/editar archivos o tocar Cloudflare MCP, preséntame un plan breve y concreto con:
1. Estructura de archivos a crear/modificar en `kropy-tenants`.
2. Lista de `section_key` y parámetros `settings` propuestos para `src/blueprint.ts` (y módulos canónicos).
3. Plan de configuración en Cloudflare (cuenta destino, comandos exactos, Watch Paths, variables vs secretos, dominio + redirect 301 `www` y WAF si aplica).
4. Si usarás Cloudflare MCP, confirma en solo lectura la cuenta activa y que no exista colisión con Workers o DNS existentes.

**Detente aquí y espera mi aprobación explícita para pasar a Fase 1.**

---

### FASE 1: REGLAS OBLIGATORIAS DE IMPLEMENTACIÓN (Ejecutar solo tras aprobación)

#### A. Reglas transversales (Aplican a `TEMPLATE` y `APP_CUSTOM`)
1. **Dependencias y Workspace:**
   - Consumir `@ikedadev/sdk`, `@astrojs/check`, `typescript` (y `cf` en `hybrid-worker`) desde `"catalog:"` en `pnpm-workspace.yaml`. Jamás crear `yarn.lock` ni `package-lock.json`.
   - Mantener `@kropy/astro-kit` sin estado global ni lectura directa de `import.meta.env`, y `@kropy/ui-blocks` como componentes presentacionales puros (preparado para futuro SSR multi-tenant).
   - Si usa widgets interactivos (agenda, cotizador), montarlos como Astro Islands opcionales (sin arrastrar JS innecesario a páginas estáticas).
2. **Seguridad Zero-Leak:**
   - `IKEDA_API_KEY`, `X-Api-Key` y `GITHUB_TOKEN` son estrictamente build-time o Worker Runtime Secrets (`secret_text`).
   - Jamás exponer secretos en `dist/_astro/`, `.cloudflare/output/.../assets/`, HTML, archivos versionados en Git, logs ni en este chat.
   - Solo variables con prefijo `PUBLIC_*` pueden llegar al cliente.
3. **Suspensión, Errores y Downgrade de Módulos:**
   - Implementar `getAstroSiteStatus()`, vista `<ServiceUnavailable />` (sin exponer jamás motivos `BILLING` ni `ADMIN`) y `404.astro`.
   - Ante `403 MODULE_DISABLED`, degradar limpiamente: omitir secciones/enlaces y rutas dinámicas (`[...slug].astro`) sin romper el build ni mostrar pantalla de suspensión.
4. **Blueprint (`src/blueprint.ts`):**
   - Tipado con `SiteSectionBlueprint` (`schema_version: SITE_SECTION_BLUEPRINT_SCHEMA_VERSION` = `1`) de `@ikedadev/sdk`, `is_structure_locked: true`, `status: "PUBLISHED"` y bloque `settings` en `snake_case` si expone diseño personalizable en *Mi Sitio Web → Diseño*.
   - Todos los campos `image` / `url` del blueprint exportable deben ser URLs `https://` válidas o `""` (nunca rutas relativas `/images/...`, que `content-api` rechaza).
   - Usar únicamente **claves canónicas de módulos** (`site_sections`, `catalog`, `blog`, `gallery`, `offers`, `bookings`, `events`, `media`, `customer_auth` — nunca alias como `sections` o `booking`).
5. **Medios:**
   - Todas las imágenes de producción viven en el R2 global de `ikedadev-platform` (`media-api`). Jamás crear un bucket R2 por cliente.

#### B. Reglas específicas si `Tipo = TEMPLATE` (`templates/<categoria>/<estilo>`)
- Configurar `base: process.env.SITE_BASE || '/'` en `astro.config.mjs`.
- Pasar toda ruta interna (`/`, `/#seccion`, `/blog`, `/favicon.svg`, `/images/...`) por `withBase(path)` normalizado contra `import.meta.env.BASE_URL` (sin dobles barras `//` cuando `BASE_URL === '/'`; respetando `https://`, `mailto:`, `tel:` y `#anclas`).
- Modo demo local obligatorio (`demo-data.ts` + assets locales) para compilar sin `IKEDA_API_KEY`.
- Registrar la plantilla y sus variantes de tema en `demos.config.mjs` (para la vitrina `kropy-templates`) y actualizar el catálogo/manifiesto si corresponde.

#### C. Reglas específicas si `Tipo = APP_CUSTOM` (`apps/<cliente>`)
- Mantener 100% aislada de `templates/`, `demos.config.mjs` y de la vitrina `kropy-templates`.
- Registrar brevemente la app en `apps/README.md` y `GEMINI.md`.

#### D. Estándar por Modo de Ejecución (`static-only` vs `hybrid-worker`)
- **Si `Modo = static-only`:**
  - Crear `<ruta>/wrangler.jsonc` con `name`, `compatibility_date` vigente y `assets: { "directory": "./dist", "not_found_handling": "404-page" }`.
  - Build command: `pnpm install --frozen-lockfile && pnpm --dir <ruta> build`
  - Deploy command: `npx wrangler deploy --config <ruta>/wrangler.jsonc --name <worker_name>`
  - Runtime Secrets: **Ninguno**.
- **Si `Modo = hybrid-worker` (Astro 7 + `@astrojs/cloudflare` + `cf@1.4.0`):**
  - Declarar `session: false` en `astro.config.mjs` (prohibido el binding `SESSION` KV).
  - **Una sola fuente de verdad:** crear `<ruta>/cloudflare.config.ts` y **NO** crear `wrangler.jsonc`.
  - En `cloudflare.config.ts`: `workersDev: false`, `previewUrls: false`, y validación **Fail-Closed** de `process.env.CLOUDFLARE_WORKER_NAME?.trim()` contra `/^[a-z0-9][a-z0-9-]{0,62}$/` (si `process.env.CI || process.env.WORKERS_CI` está activo y no es `KROPY_DEMO_BUILD === '1'` / `KROPY_STATIC_DEMO === '1'`, lanzar `Error` si falta o es inválido).
  - Agregar `"cf": "catalog:"` en `devDependencies` del paquete.
  - Build command (estático, sin interpolar env vars en shell): `pnpm install --frozen-lockfile && pnpm --dir <ruta> build`
  - Deploy command: `pnpm --dir <ruta> exec cf deploy --prebuilt --no-provision --force`
  - Build Variable obligatoria: `CLOUDFLARE_WORKER_NAME=<worker_name>` (`plain_text`).
  - Runtime Secrets obligatorios (`secret_text`, preservados automáticamente por `cf deploy` vía `keep_bindings`): `IKEDA_API_URL`, `IKEDA_API_KEY`.

#### E. Configuración de Cloudflare (Aplicar vía MCP si `SI_CON_MCP`, o entregar tabla exacta si `SOLO_TABLA_MANUAL`)
1. **Aislamiento de cuenta:**
   - `APP_CUSTOM`: configurar en la cuenta de Cloudflare del cliente (jamás ensuciar `ikedadev-platform` ni `kropy-templates`).
   - `TEMPLATE`: las demos se publican automáticamente en la vitrina `kropy-templates` (`main`); no crear Workers sueltos en `ikedadev-platform`.
2. **Workers Builds (`IkedaDev/kropy-tenants`, rama `main`, `Root directory: /`):**
   - **Watch Paths (`path_includes`):** `<ruta>/**`, `packages/**`, `pnpm-workspace.yaml`.
   - **Watch Paths (`path_excludes`):** `pnpm-lock.yaml`, `docs/**` (sumar `templates/**` en `APP_CUSTOM` y `apps/**` en `TEMPLATE`). **NUNCA** incluir `pnpm-lock.yaml` ni `["*"]`.
   - **Build Variables (`is_secret: false`):** `IKEDA_API_URL`, `IKEDA_TENANT_ID`, `SITE_URL`, `SITE_THEME` (si aplica), `CLOUDFLARE_WORKER_NAME` (si `hybrid-worker`), `PUBLIC_*` (si aplica).
   - **Build Secrets (`is_secret: true` — jamás en texto plano):** `GITHUB_TOKEN` (`read:packages`) e `IKEDA_API_KEY`. (Si no te paso valores, deja el placeholder documentado para que yo los cargue directo en el Dashboard).
   - **Guardrails de costo/observabilidad:** `workers_dev: false`, `preview_urls: false`, `observability.logs.head_sampling_rate: 0.1`, `traces: false`.
3. **Dominio, Redirect 301 y WAF (si tiene dominio propio):**
   - Adjuntar dominio apex (`<dominio>`) como Custom Domain del Worker.
   - Para `www.<dominio>`: crear registro DNS `AAAA 100::` (Proxied) + **Dynamic Redirect Rule 301** hacia `https://<dominio>` preservando path y query string (nunca servir `www` en paralelo).
   - Si expone endpoints SSR públicos (`POST /api/offers/quote`, `/api/booking/*`): configurar Rate Limiting + WAF Custom Rule bloqueando peticiones sin `Origin: https://<dominio>` o sin `Content-Type: application/json` (cero reglas `skip` abiertas).

---

### VALIDACIÓN OBLIGATORIA EN VERDE (Antes de cerrar)
Ejecuta y reporta el resultado exacto de todos los checks aplicables:
1. `pnpm blueprint:check` (si se creó/editó blueprint) y `pnpm blueprint:export <slug>` verificando JSON válido.
2. `pnpm validate` (`check`, `test`, `build` y `audit:bundle` confirmando 0 leaks y `worker.config.json` sin `SESSION` ni bindings fuera de allowlist).
3. Si es `hybrid-worker`: probar Fail-Closed (`CI=1` sin `CLOUDFLARE_WORKER_NAME` → debe fallar con exit code 1) y con `CLOUDFLARE_WORKER_NAME=test-site` verificar `name` y cero `SESSION` en `worker.config.json`.
4. Si es `static-only`: `npx wrangler deploy --config <ruta>/wrangler.jsonc --dry-run`.
5. Si es `TEMPLATE` o se tocó `packages/`: `pnpm build:demos` en verde.

---

### ENTREGABLE FINAL
Al terminar, entrégame un resumen conciso con:
1. Archivos creados/modificados y resultado de validaciones (`git status`, sin hacer `push` sin mi OK).
2. **Checklist listo para `kropy-portal.ikedadev.com`:**
   - Scopes exactos mínimos para la `IKEDA_API_KEY` M2M según los módulos del sitio.
   - Ruta del blueprint generado (`blueprints/<slug>.blueprint.json`) listo para importar en *Mi Sitio Web*.
   - Dónde pegar el Deploy Hook de Cloudflare (`tenant_webhooks` `DEBOUNCED 90s` + webhooks solo de módulos activos).
3. Estado de verificación en Cloudflare (o tabla exacta para copiar y pegar si elegí `SOLO_TABLA_MANUAL`).