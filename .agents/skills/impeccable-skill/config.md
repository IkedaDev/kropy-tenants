# Configuración Local `impeccable-skill` — Monorepo `kropy-tenants`

Configuración específica del workspace para la skill global `impeccable-skill` (`impeccable`). Complementa la skill global para tareas de auditoría, crítica, pulido, accesibilidad, simplificación y endurecimiento de UI sin duplicar `SKILL.md`.

---

## 1. Contexto Técnico del Monorepo

- **Stack y entrega:** Astro SSG en **Cloudflare Workers Static Assets**, con bloques compartidos en `@kropy/ui-blocks` y sitios independientes en `templates/*`, `templates/*/*` y `apps/*`.
- **Contratos no negociables durante refactors visuales:**
  - `SITE_BASE` / `withBase()` intacto en todas las rutas internas y activos estáticos de `templates/*`.
  - Compatibilidad con `site_settings` y CSS Custom Properties (`buildSafeCssVarsRule`): todo pulido visual en plantillas debe preservar la capacidad de personalizar `theme_preset`, colores de acento/primario y favicon por tenant.
  - **Zero-Leak:** cero credenciales (`IKEDA_API_KEY`, `GITHUB_TOKEN`) ni imports de `@kropy/astro-kit` / `@ikedadev/sdk` en código cliente.
  - **Contratos aditivos en `@kropy/ui-blocks`:** cualquier mejora en componentes compartidos debe mantener props opcionales y compatibilidad hacia atrás con `templates/*` y `apps/*`.
  - **Ciclo de vida resiliente:** verificar que el sitio siga luciendo equilibrado cuando se ocultan módulos opcionales (`403 MODULE_DISABLED` o colecciones vacías) y cuando está suspendido (`<ServiceUnavailable />`).

---

## 2. Regla Obligatoria de Delegación Multi-Sitio

> **OBLIGATORIO:** Antes de auditar, criticar, pulir o refactorizar cualquier interfaz en `templates/<...>` o `apps/<...>`, el agente **DEBE leer primero el archivo `DESIGN.md` local de esa carpeta**.

- Evalúa cada sitio contra su propia dirección visual, sistema tipográfico, paleta/tokens, escala `rem` y convenciones CSS/SCSS documentadas en su `DESIGN.md`.
- **Nunca unifiques ni mezcles lenguajes visuales entre proyectos** (ej. no reemplazar el sistema SCSS/BEM `.an-*` y base `1rem = 10px` de `apps/anami-masoterapia` por tokens `--kropy-*`, ni alterar el sistema editorial `--ed-*` / `Instrument Serif` de `templates/portfolios/minimal`).
- Cualquier ajuste estructural significativo en la dirección visual de un sitio debe reflejarse actualizando su `DESIGN.md` local.

---

## 3. Estándares Transversales de Auditoría y Pulido

### Checklist de Viewports (Cero Overflow Horizontal)
Validar layout, jerarquía visual, legibilidad y espaciado en:
- `375px` (móvil)
- `768px` (tablet)
- `1280px` / `1440px` (desktop)

### Checklist de Estados Interactivos y Edge Cases
- **Estados:** `:hover`, `:focus-visible` (contraste y visibilidad clara con teclado), `:active`, `:disabled`.
- **Medios y CMS:** fallbacks limpios ante imágenes vacías/rotas (`referrerpolicy="no-referrer"` en remotas), títulos largos, descripciones extensas o listas con 1 solo ítem / muchos ítems.
- **Movimiento:** cumplimiento estricto de `@media (prefers-reduced-motion: reduce)`.
- **Contraste y semántica:** mínimo **WCAG AA** en todos los presets/modos de color (claro, oscuro, editorial, clásico), jerarquía de encabezados (`h1` único por página), landmarks (`header`, `main`, `nav`, `footer`) y skip-link cuando aplique.

### Anti-Patrones Globales a Detectar y Eliminar
- Estética genérica de IA (gradientes neón clichés, glow innecesario, tarjetas sobrecargadas de íconos decorativos).
- Sombras pesadas y repetitivas en todos los contenedores.
- Nubes de badges/tags que compiten con el contenido principal.
- Contraste insuficiente (< WCAG AA), especialmente en texto secundario/muted sobre superficies claras u oscuras.
- JavaScript cliente innecesario para efectos puramente visuales resolubles con CSS.
