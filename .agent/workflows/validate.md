---
description: Ejecuta la validación completa del monorepo kropy-tenants (check, test, build, audit:bundle).
---

# Workflow `/validate`

Ejecuta en orden estricto todos los checks obligatorios del monorepo desde la raíz:

1. Validación de blueprints de plantillas (`pnpm blueprint:check`):
   ```bash
   pnpm blueprint:check
   ```
2. Verificación de tipos TypeScript y Astro (`pnpm check`):
   ```bash
   pnpm check
   ```
3. Tests unitarios de `@kropy/astro-kit` y apps con Vitest / Node (`pnpm test`):
   ```bash
   pnpm test
   ```
4. Build estático de todos los sitios (`pnpm build`):
   ```bash
   pnpm build
   ```
5. Auditoría de seguridad Zero-Leak en `dist/_astro/` y HTML compilado (`pnpm audit:bundle`):
   ```bash
   pnpm audit:bundle
   ```

O en un solo comando:
```bash
pnpm validate
```

## Criterio de éxito

- Exit code `0` en los cuatro pasos.
- `0` errores de TypeScript o `astro check`.
- Todos los tests de Vitest en verde.
- `audit-dist.mjs` reportando `0 leaks detected` en todos los sitios (`templates/*`, `templates/*/*`, `apps/*`).
- Cumplimiento de `.agent/rules/template-lifecycle.md`: ningún módulo desactivado o vacío genera rutas huérfanas en `dist/` ni enlaces muertos en la navegación.
