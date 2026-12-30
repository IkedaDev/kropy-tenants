import type {
  SiteSettingFieldDefinition,
  SiteSettingFieldType,
  SiteSettingOption,
  SiteSettings,
  SiteSettingsBlueprint,
} from '@ikedadev/sdk';
import type { LoaderOptions, TenantClient } from './types.js';
import { sanitizeSafeUrl } from './utils/url.js';

export type {
  SiteSettingFieldDefinition,
  SiteSettingFieldType,
  SiteSettingOption,
  SiteSettings,
  SiteSettingsBlueprint,
};

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CSS_VAR_NAME_REGEX = /^--[a-z][a-z0-9-]*$/;
const UNSAFE_CSS_VALUE_REGEX = /[{};<>\r\n]|url\s*\(|expression\s*\(|@import|javascript:/i;

export const DEFAULT_CSS_VARS_SELECTOR =
  'html:root[data-theme][data-color-mode], html:root[data-theme], html:root';

export interface ResolveSiteSettingsOptions {
  /** Legacy environment variable fallbacks (e.g. `{ theme_preset: envSiteTheme }`). */
  envFallbacks?: Record<string, unknown>;
  /** Allow `http://` URLs strictly for local development. Defaults to false. */
  allowHttpUrls?: boolean;
  /** Allow root-relative URLs (e.g. `/favicon.svg`) on `image`/`url` fields. Defaults to false. */
  allowRelativeUrls?: boolean;
}

/**
 * Validates a strict 3- or 6-digit hexadecimal color (`#RGB` or `#RRGGBB`).
 * Returns `null` on any invalid or potentially unsafe CSS input.
 */
export function sanitizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Sanitizes a single site setting value strictly according to its `SiteSettingFieldDefinition`.
 * Returns `undefined` when the value is absent or fails validation so callers can fall back cleanly.
 */
export function sanitizeSiteSettingValue(
  field: SiteSettingFieldDefinition,
  rawValue: unknown,
  options: { allowHttpUrls?: boolean; allowRelativeUrls?: boolean } = {},
): unknown {
  if (rawValue === undefined || rawValue === null) {
    return undefined;
  }

  switch (field.type) {
    case 'color': {
      const safe = sanitizeHexColor(rawValue);
      return safe ?? undefined;
    }

    case 'select': {
      if (typeof rawValue !== 'string') return undefined;
      const trimmed = rawValue.trim();
      if (!trimmed) return undefined;
      const allowed = new Set((field.options ?? []).map((opt) => opt.value));
      return allowed.has(trimmed) ? trimmed : undefined;
    }

    case 'boolean': {
      if (typeof rawValue === 'boolean') return rawValue;
      return undefined;
    }

    case 'number': {
      if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) return undefined;
      if (typeof field.min === 'number' && rawValue < field.min) return undefined;
      if (typeof field.max === 'number' && rawValue > field.max) return undefined;
      return rawValue;
    }

    case 'text':
    case 'textarea': {
      if (typeof rawValue !== 'string') return undefined;
      const trimmed = rawValue.trim();
      if (!trimmed) return undefined;
      if (typeof field.max_length === 'number' && field.max_length > 0) {
        const chars = Array.from(trimmed);
        if (chars.length > field.max_length) {
          return chars.slice(0, field.max_length).join('');
        }
      }
      return trimmed;
    }

    case 'image':
    case 'url': {
      if (typeof rawValue !== 'string') return undefined;
      const safe = sanitizeSafeUrl(rawValue, {
        allowHttp: options.allowHttpUrls === true,
        allowRelative: options.allowRelativeUrls === true,
      });
      return safe ?? undefined;
    }

    default:
      return undefined;
  }
}

/**
 * Fetches per-tenant `site_settings` from `content-api` using `@ikedadev/sdk`.
 *
 * - 100% stateless (receives `TenantClient` explicitly; compatible with Phase 3 SSR).
 * - Zero HTTP requests when `client === null` (demo mode) or `siteStatus.suspended === true`.
 * - Never throws on `401`, `403 MODULE_DISABLED`, `404`, or network failures: returns `null`.
 */
export async function fetchSiteSettings(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<SiteSettings | null> {
  if (!client || options.siteStatus?.suspended === true) {
    return null;
  }

  try {
    const result = await client.sdk.content.getSiteSettings();
    if (result.notModified || !result.data) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

/**
 * Resolves and sanitizes template settings with strict precedence per field:
 *   1. `remoteSettings.values[key]` (API)
 *   2. `options.envFallbacks[key]` (legacy env var, e.g. `SITE_THEME`)
 *   3. `blueprintSettings.values[key]` (blueprint default values)
 *   4. `field.default` (field schema default)
 *   5. `null`
 *
 * Any invalid or malicious value at a higher priority level is rejected and falls back cleanly.
 */
export function resolveSiteSettings(
  blueprintSettings: SiteSettingsBlueprint,
  remoteSettings: SiteSettings | null,
  options: ResolveSiteSettingsOptions = {},
): Record<string, unknown> {
  const remoteValues =
    remoteSettings && typeof remoteSettings.values === 'object' && remoteSettings.values !== null
      ? remoteSettings.values
      : {};
  const envFallbacks = options.envFallbacks ?? {};
  const blueprintValues =
    blueprintSettings.values && typeof blueprintSettings.values === 'object'
      ? blueprintSettings.values
      : {};

  const sanitizeOpts = {
    allowHttpUrls: options.allowHttpUrls === true,
    allowRelativeUrls: options.allowRelativeUrls === true,
  };

  const resolved: Record<string, unknown> = {};

  for (const field of blueprintSettings.schema) {
    const candidates: unknown[] = [
      remoteValues[field.key],
      envFallbacks[field.key],
      blueprintValues[field.key],
      field.default,
    ];

    let chosen: unknown = null;
    for (const candidate of candidates) {
      const sanitized = sanitizeSiteSettingValue(field, candidate, sanitizeOpts);
      if (sanitized !== undefined) {
        chosen = sanitized;
        break;
      }
    }

    resolved[field.key] = chosen;
  }

  return resolved;
}

export interface CanonicalThemeVarsInput {
  primaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  /** Optional extra CSS custom properties (e.g. template-local aliases). */
  extraVars?: Record<string, string | null | undefined>;
}

/**
 * Builds canonical `--kropy-color-*` CSS custom properties from validated hex
 * tenant colors, automatically deriving `-hover` and `-soft` interactive states.
 */
export function buildCanonicalThemeVars(
  input: CanonicalThemeVarsInput,
): Record<string, string> {
  const vars: Record<string, string> = {};
  const primary = sanitizeHexColor(input.primaryColor);
  const accent = sanitizeHexColor(input.accentColor);
  const bg = sanitizeHexColor(input.backgroundColor);

  if (primary) {
    vars['--kropy-color-primary'] = primary;
    vars['--kropy-color-primary-hover'] = `color-mix(in srgb, ${primary} 85%, #000000)`;
    vars['--kropy-color-primary-soft'] = `color-mix(in srgb, ${primary} 14%, transparent)`;
  }

  if (accent) {
    vars['--kropy-color-accent'] = accent;
    vars['--kropy-color-accent-hover'] = `color-mix(in srgb, ${accent} 85%, #000000)`;
    vars['--kropy-color-accent-soft'] = `color-mix(in srgb, ${accent} 14%, transparent)`;
  }

  if (bg) {
    vars['--kropy-color-bg'] = bg;
  }

  if (input.extraVars) {
    for (const [key, value] of Object.entries(input.extraVars)) {
      if (typeof value === 'string' && value.trim()) {
        vars[key] = value.trim();
      }
    }
  }

  return vars;
}

/**
 * Builds a safe `<style>` CSS rule declaring validated CSS Custom Properties.
 * Uses high-specificity default selector `html:root[data-theme][data-color-mode], html:root[data-theme], html:root`
 * so tenant overrides are never shadowed by preset theme selectors.
 *
 * When canonical `--kropy-color-primary` or `--kropy-color-accent` is provided as a valid hex color
 * and its `-hover` / `-soft` tokens are omitted, they are derived automatically via `color-mix()`.
 */
export function buildSafeCssVarsRule(
  vars: Record<string, string | null | undefined>,
  selector: string = DEFAULT_CSS_VARS_SELECTOR,
): string | null {
  const expanded: Record<string, string | null | undefined> = { ...vars };

  const primaryHex = sanitizeHexColor(expanded['--kropy-color-primary']);
  if (primaryHex) {
    if (!expanded['--kropy-color-primary-hover']) {
      expanded['--kropy-color-primary-hover'] = `color-mix(in srgb, ${primaryHex} 85%, #000000)`;
    }
    if (!expanded['--kropy-color-primary-soft']) {
      expanded['--kropy-color-primary-soft'] = `color-mix(in srgb, ${primaryHex} 14%, transparent)`;
    }
  }

  const accentHex = sanitizeHexColor(expanded['--kropy-color-accent']);
  if (accentHex) {
    if (!expanded['--kropy-color-accent-hover']) {
      expanded['--kropy-color-accent-hover'] = `color-mix(in srgb, ${accentHex} 85%, #000000)`;
    }
    if (!expanded['--kropy-color-accent-soft']) {
      expanded['--kropy-color-accent-soft'] = `color-mix(in srgb, ${accentHex} 14%, transparent)`;
    }
  }

  const declarations: string[] = [];

  for (const [name, rawValue] of Object.entries(expanded)) {
    if (!CSS_VAR_NAME_REGEX.test(name)) continue;
    if (typeof rawValue !== 'string') continue;
    const trimmed = rawValue.trim();
    if (!trimmed || UNSAFE_CSS_VALUE_REGEX.test(trimmed)) continue;
    declarations.push(`${name}: ${trimmed};`);
  }

  if (declarations.length === 0) {
    return null;
  }

  return `${selector} { ${declarations.join(' ')} }`;
}
