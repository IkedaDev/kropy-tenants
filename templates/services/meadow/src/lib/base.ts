/**
 * Normalizes internal routes and static public assets against `import.meta.env.BASE_URL`
 * so the template works identically at root (`/`) and under subpath demos (`/templates/services/meadow/`).
 */
export function withBase(path: string): string {
  const raw = path.trim();
  if (!raw) return import.meta.env.BASE_URL || '/';
  if (/^(https?:|mailto:|tel:|#)/i.test(raw)) {
    return raw;
  }

  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const cleanPath = raw.startsWith('/') ? raw : `/${raw}`;

  if (!base || base === '/') {
    return cleanPath;
  }
  if (cleanPath === base || cleanPath.startsWith(`${base}/`)) {
    return cleanPath;
  }
  return `${base}${cleanPath}`;
}
