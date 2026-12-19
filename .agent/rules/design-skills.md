# Regla Obligatoria: Integración de Design Skills y `DESIGN.md` Multi-Sitio

Esta regla gobierna el diseño, rediseño, auditoría y pulido de interfaces en todo el monorepo `kropy-tenants` (`templates/*`, `templates/*/*`, `apps/*` y `@kropy/ui-blocks`).

---

## 1. Arquitectura en 3 Capas (Sin Conflictos)

Toda decisión visual o de UX sigue este orden de especificidad (las capas inferiores especializan, nunca contradicen las reglas técnicas de seguridad/arquitectura):

1. **Capa 1 — Skills globales (`taste-skill` + `impeccable-skill`):** Principios generales de dirección artística, craft, accesibilidad, auditoría y pulido frontend. **Prohibido modificar las skills globales o duplicar `SKILL.md` en el repositorio.**
2. **Capa 2 — Configuración raíz del workspace (`.agents/skills/{taste-skill,impeccable-skill}/config.md`):** Contexto técnico compartido del monorepo (Astro SSG, Cloudflare Workers Static Assets, `@kropy/ui-blocks`, `SITE_BASE`/`withBase()`, `site_settings`, Zero-Leak, viewports `375px`/`768px`/`1280px`/`1440px`, estados interactivos y anti-patrones globales).
3. **Capa 3 — `DESIGN.md` local de cada plantilla o app (`templates/<...>/DESIGN.md`, `apps/<...>/DESIGN.md`):** Fuente de verdad visual de ese sitio específico (personalidad, tipografía, paleta/tokens CSS o SCSS, escala `rem`, variables dinámicas de `site_settings`/`SITE_THEME`, patrones permitidos y viewports críticos).

**Regla de oro:** Antes de diseñar, maquetar o refactorizar cualquier UI en `templates/<...>` o `apps/<...>`, **lee primero el `DESIGN.md` local** de esa carpeta y respeta sus tokens y convenciones sin mezclar estilos entre sitios.

---

## 2. Protocolo Obligatorio para Nuevas Plantillas o Sitios Custom

Al crear una nueva plantilla en `templates/<...>` o un nuevo sitio a medida en `apps/<...>`:

1. **Definir `DESIGN.md` antes de maquetar:** Crear `<proyecto>/DESIGN.md` documentando dirección visual, tipografía, paleta/tokens (incluyendo los personalizables vía `site_settings` / `SITE_THEME` en plantillas), patrones permitidos vs. anti-patrones, y estados interactivos/fallbacks.
2. **Sincronización continua:** Actualizar el `DESIGN.md` local cada vez que se realice un rediseño importante o se modifiquen tokens, escalas o presets.
3. **Cero duplicación de skills:** Nunca crear archivos `SKILL.md` locales dentro del repositorio ni alterar las skills globales del usuario.
