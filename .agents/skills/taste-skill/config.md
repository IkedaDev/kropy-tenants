# Configuración Local `taste-skill` — Monorepo `kropy-tenants`

Configuración específica del workspace para la skill global `taste-skill` (`design-taste-frontend`). Complementa la skill global sin duplicar `SKILL.md`.

---

## 1. Contexto Técnico del Monorepo

- **Arquitectura:** Astro SSG multi-tenant desplegado en **Cloudflare Workers Static Assets** (`not_found_handling: "404-page"`).
- **Paquete compartido:** `@kropy/ui-blocks` provee layouts y bloques 100% presentacionales (cero `fetch`, cero SDK, cero estilos inline hardcodeados) gobernados por CSS Custom Properties (`--kropy-*`).
- **Rutas y despliegue multi-entorno:** Toda plantilla en `templates/*` y `templates/*/*` **debe** respetar `SITE_BASE` y envolver rutas internas/estáticas con `withBase()` para soportar tanto dominios raíz como demos bajo subrutas (`pnpm build:demos`).
- **Personalización por tenant (`site_settings`):** Las plantillas consumen `site_settings` desde `content-api` (con fallback a `SITE_THEME` y defaults de `src/blueprint.ts`) e inyectan overrides vía `buildSafeCssVarsRule(...)` sobre CSS Custom Properties. Nunca hardcodear colores primarios/acento donde existan tokens configurables.
- **Seguridad Zero-Leak y Suspensión:**
  - Jamás importar `@kropy/astro-kit`, `@ikedadev/sdk` ni `src/lib/ikeda.ts` en scripts cliente o islas.
  - Mantener 0 KB de JS cliente extra en sitios que no requieran interactividad explícita.
  - Respetar `<ServiceUnavailable />` (sin CSS custom ni scripts de negocio cuando `suspended === true`) y el downgrade silencioso de módulos (`403 MODULE_DISABLED` → sin enlaces muertos ni placeholders).
  - Imágenes remotas con `referrerpolicy="no-referrer"`, URLs pasadas por `sanitizeSafeUrl`, y activos reales locales en `public/images/` para demos (prohibidas URLs ficticias como `cdn.example.com`).

---

## 2. Regla Obligatoria de Delegación Multi-Sitio

Este monorepo aloja plantillas comerciales y webs a medida con identidades visuales independientes.

> **OBLIGATORIO:** Antes de diseñar, crear o refactorizar cualquier interfaz en `templates/<...>` o `apps/<...>`, el agente **DEBE leer primero el archivo `DESIGN.md` local de esa carpeta** para aplicar su dirección visual, tipografía, paleta/tokens, escala (`rem`), convenciones de clases y componentes permitidos.

- **Prohibido mezclar sistemas visuales entre sitios** (por ejemplo, importar clases `.an-*` o la escala `1rem = 10px` de `apps/anami-masoterapia` dentro de `templates/*`, o imponer la estética editorial de `templates/portfolios/minimal` sobre `templates/base`).
- Si el sitio o plantilla aún no tiene `DESIGN.md`, créalo primero siguiendo `.agent/rules/design-skills.md`.

---

## 3. Estándares Transversales Obligatorios (Todos los Sitios)

### Viewports y Responsive
- Revisar y garantizar diseño limpio y **cero overflow horizontal** en:
  - `375px` (móvil compacto)
  - `768px` (tablet)
  - `1280px` y `1440px` (desktop estándar y amplio)
- Anchos de lectura confortables (`max-width` en `ch` o contenedor definido en el `DESIGN.md` local) y `scroll-margin-top` / `scroll-padding-top` compensando headers sticky.

### Estados Interactivos y Resiliencia
Todo elemento interactivo y bloque con datos dinámicos debe contemplar explícitamente:
- `:hover` con feedback claro y contenido (sin saltos bruscos de layout).
- `:focus-visible` con anillo de foco visible de alto contraste (`outline` / `outline-offset`).
- `:active` y `:disabled` (en botones, controles de navegación o formularios opt-in).
- **Fallbacks de medios y contenido:** degradación limpia cuando una imagen viene vacía, `null` o rota (ocultar contenedor o renderizar fallback sobrio sin `alt` roto ni huecos vacíos), y soporte a textos cortos o largos provenientes del CMS.
- **Accesibilidad de movimiento:** respetar `@media (prefers-reduced-motion: reduce)` anulando transiciones, animaciones de entrada y `scroll-behavior: smooth`.

### Anti-Patrones Globales a Evitar
- Estética genérica de IA: gradientes neón/púrpura-cian clichés, fondos con blobs/mesh sin propósito de marca, glassmorphism abusivo.
- Sombras pesadas repetitivas en cada tarjeta (preferir bordes sutiles, contraste de superficie o la política de elevación definida en el `DESIGN.md` local).
- Nubes excesivas de badges/pills decorativos sin jerarquía informativa.
- Contraste de texto o controles por debajo de **WCAG AA** (4.5:1 texto normal, 3:1 texto grande/componentes UI).
- Placeholders tipo *"Próximamente"* o enlaces muertos cuando un módulo opcional (`blog`, `galeria`, `catalog`) está desactivado o vacío.
