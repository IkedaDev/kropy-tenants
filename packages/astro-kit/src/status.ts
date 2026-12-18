import { getAstroSiteStatus } from '@ikedadev/sdk/astro';
import type {
  PublicSuspensionReason,
  ResolveSiteStatusOptions,
  SiteStatus,
  TenantClient,
} from './types.js';

function toPublicReason(rawReason: string | null | undefined): PublicSuspensionReason {
  if (!rawReason) return 'UNAVAILABLE';
  const normalized = rawReason.trim().toUpperCase();
  if (normalized === 'MAINTENANCE') {
    return 'MAINTENANCE';
  }
  // BILLING, ADMIN, ABUSE, UNKNOWN or any other internal code maps to neutral UNAVAILABLE
  return 'UNAVAILABLE';
}

/**
 * Resolves whether the tenant site is ACTIVE or SUSPENDED using `@ikedadev/sdk/astro`'s
 * `getAstroSiteStatus`.
 *
 * - In local development without credentials (`client === null` and `isProd !== true`),
 *   returns ACTIVE with `isDemoMode: true` so local dev/CI builds pass cleanly.
 * - Differentiates `MAINTENANCE` from all other suspension reasons (`BILLING`, `ADMIN`, `ABUSE`,
 *   unknown -> neutral `'UNAVAILABLE'`), never leaking billing/admin reasons to visitors.
 * - Handles transient `ERROR` results without falsely suspending an active site and without throwing.
 */
export async function resolveSiteStatus(
  client: TenantClient | null,
  options: ResolveSiteStatusOptions = {},
): Promise<SiteStatus> {
  if (!client) {
    if (options.isProd) {
      // Production build without credentials should never crash the build,
      // but marks the site neutrally unavailable rather than rendering demo content.
      return {
        status: 'SUSPENDED',
        suspended: true,
        reason: 'UNAVAILABLE',
        rawReason: 'MISSING_CREDENTIALS',
        isDemoMode: false,
      };
    }
    return {
      status: 'ACTIVE',
      suspended: false,
      reason: null,
      rawReason: null,
      isDemoMode: true,
    };
  }

  const tenantId = options.tenantId?.trim() || client.tenantId;

  try {
    const result = await getAstroSiteStatus(client.sdk, {
      ...(tenantId ? { tenantId } : {}),
      ...(options.cache !== undefined ? { cache: options.cache } : {}),
    });

    if (result.suspended || result.status === 'SUSPENDED') {
      const rawReason = result.reason ?? result.reasons?.[0] ?? null;
      return {
        status: 'SUSPENDED',
        suspended: true,
        reason: toPublicReason(rawReason),
        rawReason,
        isDemoMode: false,
      };
    }

    // Active or transient ERROR: keep site active (transient network errors must not break suspension flow)
    return {
      status: 'ACTIVE',
      suspended: false,
      reason: null,
      rawReason: result.status === 'ERROR' ? (result.code ?? 'TRANSIENT_ERROR') : null,
      isDemoMode: false,
    };
  } catch {
    return {
      status: 'ACTIVE',
      suspended: false,
      reason: null,
      rawReason: 'UNEXPECTED_ERROR',
      isDemoMode: false,
    };
  }
}
