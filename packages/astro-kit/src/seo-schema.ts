import type { SiteSettingFieldDefinition } from '@ikedadev/sdk';

export const SEO_SETTINGS_GROUP = 'SEO' as const;

export const SEO_SETTING_KEYS = {
  siteName: 'seo_site_name',
  defaultTitle: 'seo_default_title',
  defaultDescription: 'seo_default_description',
  ogImageUrl: 'seo_og_image_url',
  robotsNoindex: 'seo_robots_noindex',
} as const;

export type SeoSettingKey = (typeof SEO_SETTING_KEYS)[keyof typeof SEO_SETTING_KEYS];

export interface GlobalSeoDefaults {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  ogImageUrl?: string | null;
  robotsNoindex?: boolean;
}

/**
 * Standard reusable `site_settings` schema definitions for the `"SEO"` group.
 * Ensures every template exposes the exact same keys expected by `portal/web`
 * ("Vista previa en buscadores" card).
 *
 * Self-contained with zero runtime relative imports so `node scripts/export-blueprint.mjs`
 * can execute template `src/blueprint.ts` files natively in Node.
 */
export function createSeoSettingsSchema(
  defaults: GlobalSeoDefaults,
): SiteSettingFieldDefinition[] {
  return [
    {
      key: SEO_SETTING_KEYS.siteName,
      label: 'Nombre del sitio',
      group: SEO_SETTINGS_GROUP,
      type: 'text',
      max_length: 80,
      default: defaults.siteName,
      placeholder: defaults.siteName,
      help_text: 'Nombre de tu marca o negocio para buscadores y redes sociales.',
    },
    {
      key: SEO_SETTING_KEYS.defaultTitle,
      label: 'Título SEO principal',
      group: SEO_SETTINGS_GROUP,
      type: 'text',
      max_length: 65,
      default: defaults.defaultTitle,
      placeholder: defaults.defaultTitle,
      help_text: 'Recomendado: 50–60 caracteres',
    },
    {
      key: SEO_SETTING_KEYS.defaultDescription,
      label: 'Descripción SEO',
      group: SEO_SETTINGS_GROUP,
      type: 'textarea',
      max_length: 160,
      default: defaults.defaultDescription,
      placeholder: defaults.defaultDescription,
      help_text: 'Recomendado: 120–155 caracteres para Google',
    },
    {
      key: SEO_SETTING_KEYS.ogImageUrl,
      label: 'Imagen para compartir (Open Graph)',
      group: SEO_SETTINGS_GROUP,
      type: 'image',
      media_context: 'branding',
      default: null,
      help_text: 'Imagen al compartir en WhatsApp/redes. Ideal: 1200×630 px',
    },
    {
      key: SEO_SETTING_KEYS.robotsNoindex,
      label: 'Ocultar sitio de buscadores (noindex)',
      group: SEO_SETTINGS_GROUP,
      type: 'boolean',
      default: defaults.robotsNoindex === true,
      help_text: 'Activa solo si deseas ocultar el sitio de Google temporalmente',
    },
  ];
}

/**
 * Initial `settings.values` for the standard `"SEO"` group in template blueprints.
 * Always keeps `seo_og_image_url: null` (never `""`) for `content-api` compatibility.
 */
export function createSeoSettingsValues(defaults: GlobalSeoDefaults): Record<string, unknown> {
  return {
    [SEO_SETTING_KEYS.siteName]: defaults.siteName,
    [SEO_SETTING_KEYS.defaultTitle]: defaults.defaultTitle,
    [SEO_SETTING_KEYS.defaultDescription]: defaults.defaultDescription,
    [SEO_SETTING_KEYS.ogImageUrl]: null,
    [SEO_SETTING_KEYS.robotsNoindex]: defaults.robotsNoindex === true,
  };
}
