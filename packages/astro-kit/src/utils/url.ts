export interface SanitizeUrlOptions {
  /** Allow http:// URLs (strictly for local development). Defaults to false. */
  allowHttp?: boolean;
  /** Allow root-relative paths like `/blog` or `#section`. Defaults to true. */
  allowRelative?: boolean;
}

const UNSAFE_SCHEME_PREFIX = /^\s*(javascript|data|vbscript|file|blob):/i;

/**
 * Validates and normalizes an external or internal URL.
 * - Allows https:// always.
 * - Allows http:// ONLY when `options.allowHttp === true`.
 * - Allows safe relative paths (`/foo`, `#anchor`, `mailto:`, `tel:`) when `allowRelative !== false`.
 * - Rejects `javascript:`, `data:`, `vbscript:`, protocol-relative `//...`, and malformed URLs.
 */
export function sanitizeSafeUrl(
  url: string | null | undefined,
  options: SanitizeUrlOptions = {},
): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Reject protocol-relative URLs (e.g. //evil.com)
  if (trimmed.startsWith('//')) return null;

  // Reject control characters or whitespace-obfuscated schemes
  const strippedControl = trimmed.replace(/[\u0000-\u001F\u007F]/g, '');
  if (UNSAFE_SCHEME_PREFIX.test(strippedControl)) return null;

  const allowRelative = options.allowRelative ?? true;
  if (allowRelative) {
    if (strippedControl.startsWith('/') || strippedControl.startsWith('#')) {
      return strippedControl;
    }
    if (/^(mailto|tel):/i.test(strippedControl)) {
      return strippedControl;
    }
  }

  try {
    const parsed = new URL(strippedControl);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (parsed.protocol === 'http:' && options.allowHttp === true) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Safely normalizes sanitized editorial HTML coming from content-api.
 * Tolerates null, undefined, or non-string values without throwing.
 */
export function normalizeHtmlContent(html: string | null | undefined): string {
  if (typeof html !== 'string') return '';
  return html.trim();
}
