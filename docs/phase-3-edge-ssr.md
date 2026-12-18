# Blueprint Fase 3 — Futuro Edge SSR (`apps/edge-engine`)

Este documento describe cómo conectar a futuro un único **Cloudflare Worker SSR Multi-Tenant** (`apps/edge-engine`) reutilizando exactamente los mismos paquetes `@kropy/astro-kit` y `@kropy/ui-blocks` sin reescribir lógica de negocio ni componentes UI.

> **Estado actual:** Preparado arquitectónicamente. **NO implementar todavía** hasta superar la escala operativa de despliegues SSG individuales.

---

## 1. Arquitectura Objetivo

```text
Request (Host: clinica-norte.cl)
  │
  ▼
Cloudflare Worker (apps/edge-engine — Astro output: 'server' + @astrojs/cloudflare)
  │
  ├─ 1. Middleware (src/middleware.ts)
  │     ├─ Resuelve Host → TenantConfig en Cloudflare KV (TENANT_ROUTING_KV)
  │     ├─ Crea TenantClient por request con createTenantClient({ baseUrl, apiKey, tenantId })
  │     └─ Inyecta { client, tenantId, theme, siteUrl } en context.locals
  │
  ├─ 2. Páginas Astro (/, /blog, /blog/[...slug], /galeria, /404)
  │     ├─ Llaman a resolveSiteStatus(Astro.locals.client, { tenantId, isProd: true })
  │     ├─ Llaman a fetchSiteSections / fetchCatalogItems / fetchBlogArticles / fetchGalleries
  │     └─ Renderizan exactamente los mismos componentes de @kropy/ui-blocks
  │
  └─ 3. Cache-Control / Edge Caching
        ├─ Activo: s-maxage=60, stale-while-revalidate=300 (o purga por Cache Tag por tenantId)
        └─ Suspendido: Cache-Control: no-store + HTTP 503 (MAINTENANCE) o 403/503 neutro
```

## 2. Por qué NO habrá que reescribir paquetes

| Paquete | Garantía implementada hoy (Fase 1) | Reutilización en Fase 3 (SSR) |
| :--- | :--- | :--- |
| **`@kropy/astro-kit`** | Cero lectura de `import.meta.env`/`process.env`; cero singletons o cachés globales; `TenantClient` inyectado por parámetro. | Seguro bajo concurrencia en un mismo Worker isolate; cero riesgo de cruce de credenciales o datos entre tenants. |
| **`@kropy/ui-blocks`** | Componentes Astro 100% presentacionales sin `fetch` ni SDK; temas vía `data-theme` y CSS Custom Properties. | Idéntico en SSG y SSR; el tema se resuelve por request desde KV. |

## 3. Ejemplo de Middleware Futuro (`apps/edge-engine/src/middleware.ts`)

```ts
import { defineMiddleware } from 'astro:middleware';
import { createTenantClient } from '@kropy/astro-kit';

export const onRequest = defineMiddleware(async (context, next) => {
  const host = context.url.hostname.toLowerCase();
  const kv = context.locals.runtime.env.TENANT_ROUTING_KV;
  const raw = await kv.get(`host:${host}`, 'json');

  if (!raw) {
    return new Response('Tenant not found', { status: 404 });
  }

  context.locals.tenant = {
    tenantId: raw.tenantId,
    theme: raw.theme ?? 'default',
    siteUrl: `https://${host}`,
    client: createTenantClient({
      baseUrl: raw.apiUrl,
      apiKey: raw.apiKey,
      tenantId: raw.tenantId,
      mode: raw.mode ?? 'monolith',
    }),
  };

  return next();
});
```

## 4. Consideraciones de Seguridad para Fase 3

- Los secretos `apiKey` por tenant en KV deben almacenarse cifrados en reposo (envelope encryption con clave maestra en Worker Secret) o resolverse vía Service Binding interno hacia `content-api` usando un token de servicio con header `X-Tenant-Id` firmado.
- Nunca almacenar el `TenantClient` fuera de `context.locals`.
- Mantener la frontera de módulos interactivos (`@kropy/commerce-kit` contra `PUBLIC_API_URL`) intacta.
