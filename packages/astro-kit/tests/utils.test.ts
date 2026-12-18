import { describe, expect, it } from 'vitest';
import {
  buildSeoMeta,
  formatMoney,
  normalizeHtmlContent,
  sanitizeSafeUrl,
} from '../src/index.js';

describe('sanitizeSafeUrl', () => {
  it('allows https URLs', () => {
    expect(sanitizeSafeUrl('https://kropy.cl/servicios')).toBe('https://kropy.cl/servicios');
  });

  it('rejects http URLs by default and allows them only when allowHttp=true', () => {
    expect(sanitizeSafeUrl('http://localhost:4321/test')).toBeNull();
    expect(sanitizeSafeUrl('http://localhost:4321/test', { allowHttp: true })).toBe(
      'http://localhost:4321/test',
    );
  });

  it.each([
    'javascript:alert(1)',
    '  JAVASCRIPT:void(0)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example.com/phish',
    'file:///etc/passwd',
    'not a url',
    '',
    null,
    undefined,
  ])('rejects unsafe or invalid URL: %s', (input) => {
    expect(sanitizeSafeUrl(input)).toBeNull();
  });

  it('allows safe root-relative paths, hashes, mailto and tel by default', () => {
    expect(sanitizeSafeUrl('/blog/mi-articulo')).toBe('/blog/mi-articulo');
    expect(sanitizeSafeUrl('#contacto')).toBe('#contacto');
    expect(sanitizeSafeUrl('mailto:hola@kropy.cl')).toBe('mailto:hola@kropy.cl');
    expect(sanitizeSafeUrl('tel:+56912345678')).toBe('tel:+56912345678');
  });
});

describe('normalizeHtmlContent', () => {
  it('safely handles null, undefined, and empty strings', () => {
    expect(normalizeHtmlContent(null)).toBe('');
    expect(normalizeHtmlContent(undefined)).toBe('');
    expect(normalizeHtmlContent('   ')).toBe('');
    expect(normalizeHtmlContent('  <p>Hola</p>  ')).toBe('<p>Hola</p>');
  });
});

describe('formatMoney', () => {
  it('formats CLP with zero decimals', () => {
    const formatted = formatMoney(35000, 'CLP', 'es-CL');
    expect(formatted).toContain('35.000');
    expect(formatted).not.toContain(',00');
  });

  it('formats USD with decimals', () => {
    const formatted = formatMoney(49.5, 'USD', 'en-US');
    expect(formatted).toContain('$49.50');
  });

  it('returns empty string for invalid numbers', () => {
    expect(formatMoney(Number.NaN, 'CLP')).toBe('');
    expect(formatMoney(null, 'CLP')).toBe('');
  });
});

describe('buildSeoMeta', () => {
  it('builds title with siteName, robots and sanitized URLs', () => {
    const meta = buildSeoMeta({
      title: 'Blog',
      siteName: 'Clínica Norte',
      description: 'Artículos de salud',
      canonicalUrl: 'https://clinicanorte.cl/blog',
      ogImage: 'javascript:alert(1)',
      noindex: true,
    });

    expect(meta.title).toBe('Blog | Clínica Norte');
    expect(meta.robots).toBe('noindex, nofollow');
    expect(meta.canonicalUrl).toBe('https://clinicanorte.cl/blog');
    expect(meta.ogImage).toBeNull();
  });
});
