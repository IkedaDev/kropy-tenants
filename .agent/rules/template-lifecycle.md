# Regla Obligatoria: Ciclo de Vida de Módulos y Downgrade Resiliente

Esta regla aplica a **todas las plantillas presentes y futuras** (`templates/base`, `templates/<categoria>/<estilo>` y sitios en `apps/*`).

## 1. Separación Estricta `401` (Tenant Suspendido) vs. `403 MODULE_DISABLED` (Módulo Renunciado/Inactivo)

- **`401 Unauthorized` o `siteStatus.suspended === true`:** El tenant está suspendido. `BaseLayout.astro` debe renderizar `<ServiceUnavailable />` con `<meta name="robots" content="noindex, nofollow" />` y omitir todo contenido del negocio.
- **`403 MODULE_DISABLED` en cualquier módulo opcional (`gallery`, `blog`, `catalog`, futuros `offers`/`cart`):** El tenant sigue **ACTIVO**, simplemente no contrató o renunció a ese módulo.
  - **PROHIBIDO** activar `<ServiceUnavailable />`.
  - **PROHIBIDO** fallar el build de producción.
  - El módulo debe degradar limpiamente a estado `DISABLED` / vacío sin afectar el resto de secciones ni módulos activos.

## 2. Cero Rutas Huérfanas al Desactivar un Módulo (Patrón `[...slug].astro` Obligatorio en SSG)

- Toda ruta multipágina de módulo opcional (`/galeria`, `/blog`, etc.) **NO** puede usar un `index.astro` fijo que quede vacío o accesible cuando el módulo se apaga.
- Debe implementarse mediante `src/pages/<modulo>/[...slug].astro`:
  - `{ params: { slug: undefined } }` genera el índice `/<modulo>/`.
  - `{ params: { slug: item.slug } }` genera el detalle `/<modulo>/<slug>/`.
- Cuando el módulo devuelve `403 MODULE_DISABLED`, no tiene ítems publicados (`EMPTY`), o `siteStatus.suspended === true`:
  - `getStaticPaths()` **debe retornar `[]`**.
  - No se genera ningún HTML bajo `dist/<modulo>/`.
  - `@astrojs/sitemap` excluye la ruta automáticamente.
  - Cualquier visita a una URL antigua recibe `404.astro` vía Cloudflare Workers (`not_found_handling: "404-page"`).

## 3. Navegación, Enlaces y Layout 100% Auto-Adaptables

- Todos los enlaces del header, menú móvil, footer, botones CTA y anclas internas (`#galeria`, `#blog`, `#proyectos`, `#experiencia`, `#habilidades`, `#contacto`) deben derivarse dinámicamente de los módulos y secciones realmente activos con datos.
- Al desactivar un módulo o vaciar una sección **nunca** deben quedar enlaces muertos, espacios vacíos excesivos, bordes duplicados, grillas desbalanceadas ni placeholders tipo *"Próximamente"*.

## 4. Reactivación No Destructiva

- La plataforma congela los datos del módulo desactivado sin borrarlos.
- Al reactivar el módulo en el futuro, el siguiente rebuild debe restaurar automáticamente navegación, secciones, páginas estáticas y entradas de `sitemap.xml` sin modificar código.
