/**
 * Prefixes root-relative paths with Astro's `import.meta.env.BASE_URL` without
 * creating double slashes (`//`), while leaving external URLs and pure hash anchors untouched.
 */
export function withBase(path: string, baseUrl: string = import.meta.env.BASE_URL): string {
  const trimmed = path.trim();
  if (!trimmed) return baseUrl || '/';
  if (/^(https?:|mailto:|tel:|#)/i.test(trimmed)) {
    return trimmed;
  }

  const normalizedBase = (baseUrl || '/').replace(/\/+$/, '');
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (!normalizedBase) {
    return normalizedPath;
  }

  return `${normalizedBase}${normalizedPath}`;
}
