# Seguridad P0, SDK y Suspensión de Sitio

## 1. Zero-Leak de Credenciales

- `IKEDA_API_URL`, `IKEDA_API_KEY`, `IKEDA_TENANT_ID` y `GITHUB_TOKEN` **jamás** llevan prefijo `PUBLIC_`.
- Nunca importar `src/lib/ikeda.ts`, `@kropy/astro-kit` ni `@ikedadev/sdk` desde scripts `<script>` cliente ni islas interactivas.
- Todo build debe pasar `pnpm audit:bundle` (`scripts/audit-dist.mjs`), que falla con exit code `1` si detecta `IKEDA_API_KEY`, `X-Api-Key`, `GITHUB_TOKEN` o helpers server en `dist/_astro/` o HTML compilado.

## 2. Validación de URLs y Medios

- Toda URL externa (enlaces, CTA, imágenes, redes sociales, canonical) debe pasar por `sanitizeSafeUrl(url, { allowHttp })`.
- Permitir `https://` siempre; `http://` únicamente cuando se indique explícitamente en desarrollo local.
- Rechazar estrictamente `javascript:`, `data:`, `vbscript:`, URLs protocol-relative (`//...`) y esquemas desconocidos.
- Todas las imágenes remotas deben renderizarse con `referrerpolicy="no-referrer"` y `loading="lazy"` (o `loading="eager"` solo en imagen LCP del hero si corresponde, manteniendo `referrerpolicy="no-referrer"`).
- El HTML editorial (`content_html`) proviene sanitizado desde `content-api`, pero todos los helpers deben tolerar valores `null`, `undefined` o vacíos mediante `normalizeHtmlContent()`.

## 3. Suspensión de Sitio (Build Verde Obligatorio + SEO)

- Integrar `getAstroSiteStatus` de `@ikedadev/sdk/astro` mediante `resolveSiteStatus(client, options)` pasando `tenantId` cuando exista.
- Diferenciar únicamente `reason === 'MAINTENANCE'` ("Sitio en mantenimiento") del resto (`BILLING`, `ADMIN`, `ABUSE` o desconocido → mensaje neutro "Sitio web fuera de servicio"). **Jamás** exponer motivos de facturación, cobranza o abuso al visitante.
- Cuando `siteStatus.suspended === true`:
  - `BaseLayout.astro` renderiza un documento HTML minimalista con `<meta name="robots" content="noindex, nofollow" />` y `<ServiceUnavailable />`, omitiendo `<slot />`, header/footer, analytics, enlaces de contacto y cualquier script/isla del negocio.
  - Todos los loaders (`fetchSiteSections`, `fetchCatalogItems`, `fetchBlogArticles`, `fetchBlogArticleBySlug`, `fetchGalleries`, `fetchGalleryBySlug`) y todos los `getStaticPaths()` retornan colecciones vacías (`[]`, `{}`, `null`) sin lanzar excepciones, incluso con `isProd === true` y ante errores `401` o `403 MODULE_DISABLED`.
  - `404.astro` usa `BaseLayout.astro` para que cualquier subruta antigua (`/blog/...`, `/galeria/...`) muestre la pantalla de suspensión cuando el sitio esté suspendido y una página 404 limpia cuando esté activo.
