# Esquema Unificado de `site_sections` para Plantillas de Portafolio

Este esquema está diseñado para cargarse en `portal/web` (`content-api` → `site_sections`) para cualquier cliente que elija una plantilla de la categoría `templates/portfolios/*` (`minimal` hoy; `bento`, `editorial`, etc. mañana).

> **Recomendación operativa:** Crear las 6 secciones con `is_structure_locked: true` para que el cliente edite únicamente el contenido sin alterar las claves que consumen las plantillas.

---

## Resumen de `section_key`

| `section_key` | `display_order` | Obligatoria | Propósito |
| :--- | :---: | :---: | :--- |
| `hero` | `1` | Recomendada | Encabezado principal, rol, disponibilidad, CV y CTA principal. |
| `about` | `2` | Opcional | Biografía en richtext, puntos destacados y redes sociales. |
| `projects` | `3` | Opcional | Lista de proyectos destacados con tags, Demo y Repositorio. |
| `experience` | `4` | Opcional | Línea de tiempo de formación, prácticas, certificaciones y trabajo. |
| `skills` | `5` | Opcional | Habilidades agrupadas por categoría para escaneo rápido. |
| `contact` | `6` | Opcional | Canales directos de contacto (email, teléfono, WhatsApp, LinkedIn, GitHub). |

---

## `fields_schema` sugerido por sección

### 1. `hero`
```json
[
  { "key": "name", "label": "Nombre completo", "type": "text", "required": true },
  { "key": "role", "label": "Título o especialidad", "type": "text", "required": true },
  { "key": "headline", "label": "Titular breve", "type": "text", "required": false },
  { "key": "summary", "label": "Resumen profesional (2-3 líneas)", "type": "textarea", "required": false },
  { "key": "avatarUrl", "label": "Foto de perfil (URL https)", "type": "image", "required": false },
  { "key": "location", "label": "Ubicación", "type": "text", "required": false, "placeholder": "Santiago, Chile" },
  { "key": "availableForWork", "label": "Disponible para trabajar", "type": "boolean", "required": false },
  { "key": "availabilityLabel", "label": "Texto del badge de disponibilidad", "type": "text", "required": false, "placeholder": "Disponible para trabajar" },
  { "key": "cvUrl", "label": "Enlace a CV (PDF https)", "type": "url", "required": false },
  { "key": "primaryCtaLabel", "label": "Texto botón principal", "type": "text", "required": false, "placeholder": "Contactar" },
  { "key": "primaryCtaHref", "label": "Destino botón principal (#contacto o URL https)", "type": "url", "required": false, "placeholder": "#contacto" }
]
```

### 2. `about`
```json
[
  { "key": "title", "label": "Título de la sección", "type": "text", "required": false, "placeholder": "Sobre mí" },
  { "key": "bodyHtml", "label": "Biografía", "type": "richtext", "required": false },
  { "key": "highlights", "label": "Puntos destacados (lista)", "type": "repeater", "required": false, "fields": [
    { "key": "text", "label": "Destacado", "type": "text", "required": true }
  ]},
  { "key": "socialLinks", "label": "Enlaces sociales", "type": "repeater", "required": false, "fields": [
    { "key": "platform", "label": "Plataforma", "type": "text", "required": false, "placeholder": "linkedin" },
    { "key": "label", "label": "Etiqueta visible", "type": "text", "required": true, "placeholder": "LinkedIn" },
    { "key": "url", "label": "URL (https)", "type": "url", "required": true }
  ]}
]
```

> Nota: `extractPortfolioContent` acepta `about.bodyHtml` tanto como `string` HTML como objeto TipTap `{ html: string }`, y también `about.highlights` como `string[]` o `Array<{ text: string }>`.

### 3. `projects`
```json
[
  { "key": "title", "label": "Título", "type": "text", "required": false, "placeholder": "Proyectos" },
  { "key": "subtitle", "label": "Subtítulo", "type": "text", "required": false },
  { "key": "items", "label": "Proyectos", "type": "repeater", "required": false, "fields": [
    { "key": "title", "label": "Nombre del proyecto", "type": "text", "required": true },
    { "key": "summary", "label": "Resumen", "type": "textarea", "required": false },
    { "key": "role", "label": "Rol desempeñado", "type": "text", "required": false },
    { "key": "period", "label": "Año o período", "type": "text", "required": false, "placeholder": "2026" },
    { "key": "imageUrl", "label": "Imagen miniatura (URL https)", "type": "image", "required": false },
    { "key": "tags", "label": "Tecnologías / herramientas (separadas por coma o arreglo)", "type": "text", "required": false },
    { "key": "demoUrl", "label": "URL Demo (https)", "type": "url", "required": false },
    { "key": "repoUrl", "label": "URL Repositorio (https)", "type": "url", "required": false },
    { "key": "featured", "label": "Destacado", "type": "boolean", "required": false }
  ]}
]
```

### 4. `experience`
```json
[
  { "key": "title", "label": "Título", "type": "text", "required": false, "placeholder": "Experiencia y Formación" },
  { "key": "items", "label": "Trayectoria", "type": "repeater", "required": false, "fields": [
    { "key": "role", "label": "Cargo, título o certificación", "type": "text", "required": true },
    { "key": "organization", "label": "Empresa o institución", "type": "text", "required": true },
    { "key": "period", "label": "Período", "type": "text", "required": true, "placeholder": "2024 – 2026" },
    { "key": "location", "label": "Ubicación / Modalidad", "type": "text", "required": false },
    { "key": "summary", "label": "Logros o descripción breve", "type": "textarea", "required": false },
    { "key": "type", "label": "Tipo (work | education | certification)", "type": "text", "required": false }
  ]}
]
```

### 5. `skills`
```json
[
  { "key": "title", "label": "Título", "type": "text", "required": false, "placeholder": "Habilidades" },
  { "key": "groups", "label": "Grupos de habilidades", "type": "repeater", "required": false, "fields": [
    { "key": "category", "label": "Categoría", "type": "text", "required": true, "placeholder": "Frontend" },
    { "key": "items", "label": "Habilidades (separadas por coma o arreglo)", "type": "text", "required": true }
  ]}
]
```

### 6. `contact`
```json
[
  { "key": "title", "label": "Título", "type": "text", "required": false, "placeholder": "Contacto" },
  { "key": "subtitle", "label": "Subtítulo", "type": "text", "required": false },
  { "key": "email", "label": "Correo electrónico", "type": "email", "required": false },
  { "key": "phone", "label": "Teléfono", "type": "phone", "required": false },
  { "key": "whatsappUrl", "label": "Enlace WhatsApp (https)", "type": "url", "required": false },
  { "key": "linkedinUrl", "label": "LinkedIn (https)", "type": "url", "required": false },
  { "key": "githubUrl", "label": "GitHub (https)", "type": "url", "required": false },
  { "key": "location", "label": "Ubicación", "type": "text", "required": false }
]
```

---

## Módulos Opcionales (`gallery` y `blog`)

Si el cliente contrata **Galería** o **Blog**, la plantilla los detecta automáticamente vía `@kropy/astro-kit`, agrega sus secciones y enlaces de navegación y genera `/galeria` y `/blog`. Si el cliente renuncia a cualquiera de ellos (`403 MODULE_DISABLED`), la plantilla oculta la sección y elimina sus rutas estáticas en el siguiente rebuild sin afectar las 6 secciones del portafolio.
