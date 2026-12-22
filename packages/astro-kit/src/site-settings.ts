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

/**
 * Builds a safe `<style>` CSS rule declaring validated CSS Custom Properties.
 * Uses high-specificity default selector `:root, :root[data-theme], :root[data-color-mode]`
 * so tenant overrides are never shadowed by preset theme selectors in `tokens.css` or `editorial.css`.
 */
export function buildSafeCssVarsRule(
  vars: Record<string, string | null | undefined>,
  selector: string = DEFAULT_CSS_VARS_SELECTOR,
): string | null {
  const declarations: string[] = [];

  for (const [name, rawValue] of Object.entries(vars)) {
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
