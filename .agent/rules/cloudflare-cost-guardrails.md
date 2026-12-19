# Guardrails Obligatorios de Costos y Seguridad en Cloudflare

Esta regla aplica a **todos los Workers, sitios SSG/SSR, buckets R2 y zonas DNS** gestionados desde `kropy-tenants` y proyectos relacionados en Cloudflare, con el objetivo de evitar cargos inesperados en factura y garantizar que el tráfico productivo pase siempre por WAF y Rate Limiting.

## 1. Workers Observability (Control de Costos)

- **PROHIBIDO** dejar `head_sampling_rate: 1` (100%) o `traces.enabled: true` de forma permanente en producción.
- Todos los archivos `wrangler.jsonc` / `wrangler.toml` del monorepo deben declarar esta configuración estándar:

```jsonc
"observability": {
  "enabled": true,
  "head_sampling_rate": 0.1,
  "logs": {
    "enabled": true,
    "head_sampling_rate": 0.1,
    "persist": true,
    "invocation_logs": false
  },
  "traces": {
    "enabled": false
  }
}
```

- Solo se permite habilitar `traces` o subir `head_sampling_rate` temporalmente durante una depuración activa, revirtiendo a la configuración estándar inmediatamente después.

## 2. Exposición de Workers (`workers.dev` y `preview_urls`)

- Mantener `"preview_urls": false` en todos los Workers del monorepo.
- Mantener `"workers_dev": false` **únicamente en Workers que ya tengan un dominio propio conectado en producción** (por ejemplo, `anami-web`, `anami-backend`, `anami-backend-qa` bajo `temucomasajes.cl`), para asegurar que el 100% del tráfico pase obligatoriamente por el WAF y el Rate Limiting de la zona.
- En el catálogo de demos (`wrangler.demos.jsonc` / `kropy-templates`), en las plantillas base (`templates/*`) y en sitios de clientes en fase de desarrollo **sin dominio propio conectado**, mantener `workers_dev` habilitado (no forzar `"workers_dev": false`) para poder mostrar avances mediante `*.workers.dev`. En cuanto un cliente conecte su dominio propio en producción, pasar su Worker a `"workers_dev": false`.

## 3. Certificados SSL (Sin Advanced Certificate Manager)

- **PROHIBIDO** crear subdominios de segundo nivel (por ejemplo, `qa.api.temucomasajes.cl` o `*.api.dominio.tld`), ya que no están cubiertos por Universal SSL gratuito y obligan a contratar **Advanced Certificate Manager ($10 USD/mes)**.
- Usar siempre **subdominios de primer nivel** (por ejemplo, `api-qa.temucomasajes.cl`, `api.temucomasajes.cl`, `kropy-templates.ikedadev.com`), cubiertos sin costo por Universal SSL.

## 4. Buckets R2 (Sin `*.r2.dev`)

- **PROHIBIDO** habilitar el dominio público gestionado `*.r2.dev` en buckets R2 productivos o de pruebas, ya que omite la caché CDN de Cloudflare y el WAF, aumentando operaciones facturables y exposición a abuso.
- Servir siempre los objetos públicos mediante **Custom Domains** de primer nivel conectados a la zona Cloudflare y con cabeceras `Cache-Control` configuradas.

## 5. Gestión de Secretos

- Toda variable sensible (`IKEDA_API_KEY`, `IKEDA_PUBLIC_API_KEY`, `GITHUB_TOKEN`, tokens de terceros, llaves de firma, etc.) debe gestionarse **siempre** como secreto cifrado (`secret_text` vía `wrangler secret put` o Secrets de Cloudflare Workers / Workers Builds).
- **PROHIBIDO** declarar credenciales o llaves sensibles en texto plano dentro de `vars` en `wrangler.jsonc` / `wrangler.toml` o en variables de build no secretas.
