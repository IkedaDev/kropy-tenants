export const SITE_MANIFEST_SCHEMA_VERSION = 1 as const;

export type SiteTier = 'template' | 'semi-custom' | 'enterprise';

export type SiteModuleId =
  | 'sections'
  | 'catalog'
  | 'offers'
  | 'blog'
  | 'gallery'
  | 'booking'
  | 'customer_auth';

export type SiteRuntimeMode = 'static-only' | 'hybrid-worker';

export type SiteInjectableRoute = 'blog' | 'gallery' | 'booking' | 'notFound';

export interface SiteRuntimeManifest {
  mode: SiteRuntimeMode;
  adapter: 'none' | 'cloudflare';
  compatibility_flags: string[];
  build_env: string[];
  runtime_secrets: string[];
  ssr_endpoints: string[];
}

export interface SiteModulesManifest {
  supported: SiteModuleId[];
  inject_routes: Partial<Record<SiteInjectableRoute, boolean>>;
}

export interface SiteThemesManifest {
  default: string;
  available: string[];
  supports_color_mode_toggle: boolean;
}

/**
 * Capability & runtime manifest for a Kropy site (`templates/*` or `apps/*`).
 * Exportable to JSON so `portal/bff` can automate Cloudflare Worker provisioning,
 * Build Watch Paths, and Worker Runtime Secrets without per-tenant code edits.
 */
export interface SiteManifest {
  schema_version: typeof SITE_MANIFEST_SCHEMA_VERSION;
  id: string;
  tier: SiteTier;
  package_name: string;
  worker_name_default: string;
  runtime: SiteRuntimeManifest;
  modules: SiteModulesManifest;
  slots: Record<string, string[]>;
  themes: SiteThemesManifest;
}

const VALID_TIERS = new Set<SiteTier>(['template', 'semi-custom', 'enterprise']);
const VALID_RUNTIME_MODES = new Set<SiteRuntimeMode>(['static-only', 'hybrid-worker']);
const VALID_MODULES = new Set<SiteModuleId>([
  'sections',
  'catalog',
  'offers',
  'blog',
  'gallery',
  'booking',
  'customer_auth',
]);

/**
 * Validates a `SiteManifest` for consistency between runtime mode, adapter,
 * secrets, SSR endpoints, and theme configuration.
 */
export function validateSiteManifest(manifest: SiteManifest): string[] {
  const errors: string[] = [];

  if (manifest.schema_version !== SITE_MANIFEST_SCHEMA_VERSION) {
    errors.push(
      `schema_version must be ${SITE_MANIFEST_SCHEMA_VERSION} (got ${String(manifest.schema_version)})`,
    );
  }

  if (!manifest.id?.trim()) {
    errors.push('id must be a non-empty string');
  }

  if (!VALID_TIERS.has(manifest.tier)) {
    errors.push(`invalid tier "${String(manifest.tier)}"`);
  }

  if (!manifest.package_name?.trim()) {
    errors.push('package_name must be a non-empty string');
  }

  if (!manifest.worker_name_default?.trim()) {
    errors.push('worker_name_default must be a non-empty string');
  }

  if (!VALID_RUNTIME_MODES.has(manifest.runtime.mode)) {
    errors.push(`invalid runtime.mode "${String(manifest.runtime.mode)}"`);
  }

  if (manifest.runtime.mode === 'static-only') {
    if (manifest.runtime.adapter !== 'none') {
      errors.push('static-only sites must declare runtime.adapter = "none"');
    }
    if (manifest.runtime.runtime_secrets.length > 0) {
      errors.push('static-only sites must have empty runtime.runtime_secrets');
    }
    if (manifest.runtime.ssr_endpoints.length > 0) {
      errors.push('static-only sites must have empty runtime.ssr_endpoints');
    }
  } else if (manifest.runtime.mode === 'hybrid-worker') {
    if (manifest.runtime.adapter !== 'cloudflare') {
      errors.push('hybrid-worker sites must declare runtime.adapter = "cloudflare"');
    }
  }

  for (const mod of manifest.modules.supported) {
    if (!VALID_MODULES.has(mod)) {
      errors.push(`unknown module "${String(mod)}" in modules.supported`);
    }
  }

  if (!manifest.themes.default?.trim()) {
    errors.push('themes.default must be a non-empty string');
  } else if (
    manifest.themes.available.length > 0 &&
    !manifest.themes.available.includes(manifest.themes.default)
  ) {
    errors.push(`themes.default "${manifest.themes.default}" is not in themes.available`);
  }

  return errors;
}
