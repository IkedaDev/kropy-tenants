import { describe, expect, it, vi } from 'vitest';
import {
  createTenantClient,
  fetchBlogArticleBySlug,
  fetchBlogArticles,
  fetchCatalogItems,
  fetchGalleries,
  fetchGalleryBySlug,
  fetchSiteSections,
  type SiteStatus,
} from '../src/index.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('astro-kit loaders resilience & multi-tenant isolation', () => {
  it('short-circuits all loaders without network calls when siteStatus.suspended === true', async () => {
    const fetchSpy = vi.fn<typeof globalThis.fetch>();
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_suspended',
      fetch: fetchSpy,
    });

    const suspendedStatus: SiteStatus = {
      status: 'SUSPENDED',
      suspended: true,
      reason: 'UNAVAILABLE',
    };

    const [sections, catalog, articles, article, galleries, gallery] = await Promise.all([
      fetchSiteSections(client, { siteStatus: suspendedStatus }),
      fetchCatalogItems(client, { siteStatus: suspendedStatus }),
      fetchBlogArticles(client, { siteStatus: suspendedStatus }),
      fetchBlogArticleBySlug(client, 'primer-post', { siteStatus: suspendedStatus }),
      fetchGalleries(client, { siteStatus: suspendedStatus }),
      fetchGalleryBySlug(client, 'instalaciones', { siteStatus: suspendedStatus }),
    ]);

    expect(sections).toEqual({});
    expect(catalog).toEqual([]);
    expect(articles).toEqual([]);
    expect(article).toBeNull();
    expect(galleries).toEqual([]);
    expect(gallery).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns empty collections gracefully on 401 Unauthorized without throwing', async () => {
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_unauthorized',
      fetch: async () =>
        jsonResponse(
          {
            success: false,
            message: 'Unauthorized',
            data: { code: 'UNAUTHORIZED' },
            timestamp: new Date().toISOString(),
          },
          401,
        ),
    });

    expect(await fetchSiteSections(client)).toEqual({});
    expect(await fetchCatalogItems(client)).toEqual([]);
    expect(await fetchBlogArticles(client)).toEqual([]);
    expect(await fetchBlogArticleBySlug(client, 'any-slug')).toBeNull();
    expect(await fetchGalleries(client)).toEqual([]);
    expect(await fetchGalleryBySlug(client, 'any-gallery')).toBeNull();
  });

  it('returns empty collections gracefully on 403 MODULE_DISABLED without throwing', async () => {
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_no_modules',
      fetch: async () =>
        jsonResponse(
          {
            success: false,
            message: 'Module is disabled for this tenant',
            data: { code: 'MODULE_DISABLED' },
            timestamp: new Date().toISOString(),
          },
          403,
        ),
    });

    expect(await fetchSiteSections(client)).toEqual({});
    expect(await fetchCatalogItems(client)).toEqual([]);
    expect(await fetchBlogArticles(client)).toEqual([]);
    expect(await fetchBlogArticleBySlug(client, 'post-1')).toBeNull();
    expect(await fetchGalleries(client)).toEqual([]);
    expect(await fetchGalleryBySlug(client, 'galeria-1')).toBeNull();
  });

  it('maintains strict multi-tenant isolation between two concurrent client instances (Phase 3 SSR guarantee)', async () => {
    const tenantAFetch: typeof globalThis.fetch = async (_input, init) => {
      const headers = new Headers(init?.headers);
      expect(headers.get('X-Api-Key')).toBe('sk_tenant_alpha');
      return jsonResponse({
        success: true,
        data: [
          {
            id: 'sec-a',
            tenant_id: 'tenant-alpha',
            section_key: 'hero',
            title: 'Clínica Alpha',
            description: null,
            display_order: 1,
            fields_schema: [],
            content: { headline: 'Bienvenidos a Clínica Alpha' },
            status: 'PUBLISHED',
            is_structure_locked: false,
            published_at: '2026-01-01T00:00:00Z',
            updated_by: null,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
            deleted_at: null,
          },
        ],
        timestamp: new Date().toISOString(),
      });
    };

    const tenantBFetch: typeof globalThis.fetch = async (_input, init) => {
      const headers = new Headers(init?.headers);
      expect(headers.get('X-Api-Key')).toBe('sk_tenant_beta');
      return jsonResponse({
        success: true,
        data: [
          {
            id: 'sec-b',
            tenant_id: 'tenant-beta',
            section_key: 'hero',
            title: 'Estudio Beta',
            description: null,
            display_order: 1,
            fields_schema: [],
            content: { headline: 'Bienvenidos a Estudio Beta' },
            status: 'PUBLISHED',
            is_structure_locked: false,
            published_at: '2026-01-01T00:00:00Z',
            updated_by: null,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
            deleted_at: null,
          },
        ],
        timestamp: new Date().toISOString(),
      });
    };

    const clientA = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_tenant_alpha',
      tenantId: 'tenant-alpha',
      fetch: tenantAFetch,
    });

    const clientB = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_tenant_beta',
      tenantId: 'tenant-beta',
      fetch: tenantBFetch,
    });

    const [sectionsA, sectionsB] = await Promise.all([
      fetchSiteSections(clientA),
      fetchSiteSections(clientB),
    ]);

    expect(sectionsA.hero?.title).toBe('Clínica Alpha');
    expect(sectionsB.hero?.title).toBe('Estudio Beta');
    expect(sectionsA.hero?.content.headline).not.toBe(sectionsB.hero?.content.headline);
  });

  it('sanitizes unsafe image URLs in catalog items', async () => {
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_catalog',
      fetch: async () =>
        jsonResponse({
          success: true,
          data: [
            {
              id: 'item-1',
              tenant_id: 't1',
              category_id: null,
              sku: null,
              name: 'Masaje Descontracturante',
              description: 'Sesión de 60 minutos',
              image_url: 'javascript:alert(1)',
              gallery_urls: [
                'https://cdn.example.com/img1.webp',
                'data:text/html,<script>alert(1)</script>',
              ],
              base_price: 35000,
              currency: 'CLP',
              tax_rate_bps: 1900,
              tax_included: true,
              is_active: true,
              item_type: 'SERVICE',
              duration_minutes: 60,
              buffer_minutes: 10,
              metadata: {},
              variants: [],
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              deleted_at: null,
            },
          ],
          pagination: {
            page: 1,
            limit: 50,
            total_items: 1,
            total_pages: 1,
            has_next_page: false,
            has_prev_page: false,
          },
          timestamp: new Date().toISOString(),
        }),
    });

    const items = await fetchCatalogItems(client);
    expect(items).toHaveLength(1);
    expect(items[0]?.image_url).toBeNull();
    expect(items[0]?.gallery_urls).toEqual(['https://cdn.example.com/img1.webp']);
    expect(items[0]?.duration_minutes).toBe(60);
  });
});
