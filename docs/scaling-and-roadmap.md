# Escalamiento y Roadmap Arquitectónico (`kropy-tenants`)

Este documento define las reglas para escalar `kropy-tenants` en cuatro dimensiones —**catálogo de plantillas**, **actualizaciones del SDK**, **nuevos módulos funcionales** y **volumen de clientes**— sin romper sitios productivos ni reescribir paquetes compartidos.

---

## 1. Cómo Escalar el Catálogo de Plantillas

### Convención de carpetas y nombres
- Toda plantilla comercial se organiza por vertical y estilo en `templates/<categoria>/<estilo>`:
  - Ejemplo actual: `templates/portfolios/minimal` (`@kropy/tpl-portfolio-minimal`).
  - Futuros ejemplos: `templates/portfolios/bento`, `templates/clinics/clean`, `templates/restaurants/bistro`.
- `pnpm-workspace.yaml` ya descubre automáticamente 1 y 2 niveles (`templates/*` y `templates/*/*`), y `scripts/audit-dist.mjs` audita ambos niveles sin configuración adicional.

### Contratos compartidos de `site_sections`
- Todas las plantillas de una misma categoría deben consumir el **mismo contrato de datos** en `@kropy/astro-kit` (por ejemplo, `extractPortfolioContent` sobre las 6 `site_sections` documentadas en [docs/portfolio-sections-schema.md](portfolio-sections-schema.md)).
- Beneficio directo: un cliente puede migrar de `minimal` a un futuro `bento` o `editorial` cambiando únicamente el Deploy/Build config del Worker sin recargar ni migrar su contenido en `portal/web`.

### Requisitos mínimos obligatorios de toda plantilla nueva
- [ ] `astro.config.mjs` con `output: 'static'`, `base: process.env.SITE_BASE || '/'` y `@astrojs/sitemap` condicional a `SITE_URL`.
- [ ] Helper `src/lib/base.ts` (`withBase`) aplicado a navegación, `favicon.svg` e imágenes locales de `public/`.
- [ ] `src/lib/ikeda.ts` como único lector de env vars + `src/lib/demo-data.ts` con **activos visuales reales** en `public/images/` (nunca URLs placeholder rotas).
- [ ] Rutas opcionales (`/blog`, `/galeria`, etc.) implementadas con **`[...slug].astro`** (cero rutas huérfanas ante `403 MODULE_DISABLED` o `EMPTY`).
- [ ] `src/pages/404.astro` envuelto en `BaseLayout.astro` (respeta `siteStatus.suspended`).
- [ ] `wrangler.jsonc` con `assets.not_found_handling: "404-page"` y `observability` habilitado, más `public/_headers`.
- [ ] Registrada en `demos.config.mjs` y pasando `pnpm validate` + `pnpm build:demos` con **0 leaks**.

---

## 2. Cómo Escalar Cambios de `@ikedadev/sdk` y Paquetes Compartidos

- **Versión única centralizada:** `@ikedadev/sdk` y el toolchain (`astro`, `wrangler`, `vitest`, `typescript`) se declaran una sola vez en `pnpm-workspace.yaml` bajo `catalog:` y se referencian como `"catalog:"` en cada `package.json`.
- **Propagación selectiva vía Build Watch Paths:** Al subir `@ikedadev/sdk` en `pnpm-workspace.yaml` (ej. `0.1.2` → `0.1.3`), Cloudflare Workers Builds dispara rebuild automático de los tenants que observan `pnpm-workspace.yaml`, sin depender de `pnpm-lock.yaml`.
- **Contratos 100% aditivos:** Toda evolución en `@kropy/astro-kit` y `@kropy/ui-blocks` debe ser **aditiva y opcional** (nuevos campos opcionales, nuevos helpers o nuevos props con default) para no romper `templates/base`, `templates/*/*` ni las webs a medida en `apps/*`.

---

## 3. Cómo Escalar hacia Nuevos Módulos Funcionales (Ofertas, Carrito, Reservas)

### Módulos estáticos de solo lectura (ej. Ofertas, Testimonios, FAQ)
- Se incorporan como helpers tolerantes a `403 MODULE_DISABLED` en `@kropy/astro-kit` + componentes presentacionales en `@kropy/ui-blocks`.
- Mantienen **0 KB de JavaScript cliente** y siguen el patrón `[...slug].astro` si agregan páginas dedicadas.

### Frontera para módulos interactivos o de escritura (ej. Carrito, Reservas, Formularios Transaccionales)
- **Aislamiento en islas opt-in o paquete dedicado** (ej. `packages/commerce-kit` / `@kropy/commerce-kit`).
- **Autenticación pública separada:** Toda isla cliente se comunica exclusivamente contra un **BFF público** configurado con `PUBLIC_API_URL` (con CORS, rate-limiting y tokens de sesión propios). **Jamás** usa `IKEDA_API_KEY` ni importa `@kropy/astro-kit`.
- **Zero-cost para sitios que no lo activan:** Los sitios informativos o portafolios que no habiliten el módulo continúan enviando **0 KB de JS cliente extra**.

---

## 4. Cómo Escalar en Volumen de Clientes (Fase 1+2 → Fase 3)

| Fase | Arquitectura | Cuándo aplica | Ventajas y límite operativo |
| :--- | :--- | :--- | :--- |
| **Fase 1 (Hoy)** | Plantillas SSG (`templates/*`) desplegadas en $N$ Workers Static Assets individuales (`--name <worker-name>`). | Primeras decenas a cientos de clientes estándar. | Latencia mínima en edge, costo casi cero, aislamiento total por cliente, cero estado compartido. Techo operativo: gestión de $N$ proyectos/webhooks y tiempos de rebuild masivos al tocar `packages/*`. |
| **Fase 2 (Hoy)** | Webs a medida en `apps/*` compartiendo `@kropy/astro-kit` y `@kropy/ui-blocks`. | Clientes con diseño o BFF custom (`anami-masoterapia`, `ikedadev-portfolio`). | Flexibilidad total sin bifurcar el SDK ni las reglas de seguridad. |
| **Fase 3 (Futuro)** | Worker único SSR multi-tenant (`apps/edge-engine`) resolviendo tenants por `Host` + Cloudflare KV. | Al superar el techo operativo de $N$ Workers SSG individuales o requerir cambios instantáneos sin rebuild. | Reutiliza **exactamente** `@kropy/astro-kit` y `@kropy/ui-blocks` sin reescrituras gracias a la inyección explícita de `TenantClient` y ausencia de estado global. Ver diseño completo en [docs/phase-3-edge-ssr.md](phase-3-edge-ssr.md). |
