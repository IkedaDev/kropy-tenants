import { describe, expect, it, vi } from 'vitest';
import {
  createTenantClient,
  fetchBlogArticleBySlug,
  fetchBlogArticles,
  fetchCatalogItems,
  fetchGalleries,
  fetchGalleryBySlug,
  fetchPublicCalendarsModule,
  fetchPublicWebCalendarsModule,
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

  it('requests include_items=true and maps ordered SDK GalleryItem entries', async () => {
    const requestedUrls: string[] = [];
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_gallery',
      fetch: async (input) => {
        requestedUrls.push(String(input));
        return jsonResponse({
          success: true,
          data: [
            {
              id: 'gal-1',
              tenant_id: 't1',
              slug: 'nuestro-espacio',
              title: 'Nuestro Espacio',
              description: 'Salas de terapia y luz natural.',
              cover_image_url: 'https://cdn.example.com/cover.jpg',
              status: 'PUBLISHED',
              display_order: 1,
              event_date: null,
              category: null,
              tags: [],
              location: null,
              credit: null,
              is_featured: false,
              seo: {},
              metadata: {},
              published_at: '2026-01-01T00:00:00Z',
              updated_by: null,
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              deleted_at: null,
              items_count: 2,
              items: [
                {
                  id: 'gi-2',
                  tenant_id: 't1',
                  gallery_id: 'gal-1',
                  title: 'Sala Norte',
                  caption: 'Luz de tarde',
                  image_url: 'https://cdn.example.com/photo-2.jpg',
                  alt_text: 'Sala norte iluminada',
                  display_order: 2,
                  metadata: {},
                  created_at: '2026-01-01T00:00:00Z',
                  updated_at: '2026-01-01T00:00:00Z',
                  deleted_at: null,
                },
                {
                  id: 'gi-1',
                  tenant_id: 't1',
                  gallery_id: 'gal-1',
                  title: 'Recepción',
                  caption: null,
                  image_url: 'https://cdn.example.com/photo-1.jpg',
                  alt_text: 'Recepción principal',
                  display_order: 1,
                  metadata: {},
                  created_at: '2026-01-01T00:00:00Z',
                  updated_at: '2026-01-01T00:00:00Z',
                  deleted_at: null,
                },
              ],
            },
          ],
          timestamp: new Date().toISOString(),
        });
      },
    });

    const galleries = await fetchGalleries(client);
    expect(requestedUrls[0]).toContain('include_items=true');
    expect(galleries).toHaveLength(1);
    expect(galleries[0]?.images).toEqual([
      {
        id: 'gi-1',
        url: 'https://cdn.example.com/photo-1.jpg',
        alt: 'Recepción principal',
        title: 'Recepción',
        caption: 'Recepción',
        width: undefined,
        height: undefined,
      },
      {
        id: 'gi-2',
        url: 'https://cdn.example.com/photo-2.jpg',
        alt: 'Sala norte iluminada',
        title: 'Sala Norte',
        caption: 'Luz de tarde',
        width: undefined,
        height: undefined,
      },
    ]);
  });

  it('maps additive Gallery and GalleryItem editorial metadata (category, is_featured, credit, location)', async () => {
    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_gallery_meta',
      fetch: async () =>
        jsonResponse({
          success: true,
          data: [
            {
              id: 'gal-darkroom-1',
              tenant_id: 't1',
              slug: 'geometrias-del-silencio',
              title: 'Geometrías del Silencio',
              description: 'Serie arquitectónica sobre hormigón y sombra.',
              cover_image_url: 'https://cdn.example.com/arch-cover.webp',
              status: 'PUBLISHED',
              display_order: 1,
              event_date: '2026-03-15',
              category: 'Arquitectura',
              tags: ['hormigón', 'brutalismo'],
              location: 'Santiago, Chile',
              credit: 'Mateo Valenzuela',
              is_featured: true,
              seo: {
                meta_title: 'Geometrías del Silencio — Serie',
                meta_description: 'Arquitectura y sombra.',
                canonical_url: 'https://estudio.cl/galeria/geometrias-del-silencio/',
                og_image_url: 'https://cdn.example.com/arch-og.webp',
                noindex: false,
              },
              metadata: {},
              published_at: '2026-03-20T00:00:00Z',
              updated_by: null,
              created_at: '2026-03-20T00:00:00Z',
              updated_at: '2026-03-20T00:00:00Z',
              deleted_at: null,
              items_count: 1,
              items: [
                {
                  id: 'gi-arch-1',
                  tenant_id: 't1',
                  gallery_id: 'gal-darkroom-1',
                  title: 'Pabellón Poniente',
                  caption: 'Luz rasante de otoño sobre hormigón visto.',
                  image_url: 'https://cdn.example.com/arch-1.webp',
                  alt_text: 'Pabellón de hormigón visto',
                  display_order: 1,
                  metadata: {
                    credit: 'Mateo Valenzuela',
                    location: 'Parque Bicentenario, Santiago',
                  },
                  created_at: '2026-03-20T00:00:00Z',
                  updated_at: '2026-03-20T00:00:00Z',
                  deleted_at: null,
                },
              ],
            },
          ],
          timestamp: new Date().toISOString(),
        }),
    });

    const galleries = await fetchGalleries(client);
    expect(galleries).toHaveLength(1);
    const [series] = galleries;
    expect(series?.category).toBe('Arquitectura');
    expect(series?.is_featured).toBe(true);
    expect(series?.location).toBe('Santiago, Chile');
    expect(series?.credit).toBe('Mateo Valenzuela');
    expect(series?.event_date).toBe('2026-03-15');
    expect(series?.tags).toEqual(['hormigón', 'brutalismo']);
    expect(series?.items_count).toBe(1);
    expect(series?.seo?.meta_title).toBe('Geometrías del Silencio — Serie');
    expect(series?.images[0]?.title).toBe('Pabellón Poniente');
    expect(series?.images[0]?.credit).toBe('Mateo Valenzuela');
    expect(series?.images[0]?.location).toBe('Parque Bicentenario, Santiago');
  });

  it('fetches opt-in public calendars and degrades gracefully on 403 MODULE_DISABLED', async () => {
    const activeClient = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_events_ok',
      fetch: async () =>
        jsonResponse({
          success: true,
          data: [
            {
              id: 'cal-pub-1',
              tenant_id: 't1',
              name: 'Agenda Veterinaria',
              timezone: 'America/Santiago',
              allow_overlaps: false,
              is_public: true,
              working_hours: { mon: [{ start: '09:00', end: '18:00' }] },
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
            },
            {
              id: 'cal-priv-2',
              tenant_id: 't1',
              name: 'Quirófano Interno',
              timezone: 'America/Santiago',
              allow_overlaps: false,
              is_public: false,
              working_hours: null,
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
            },
          ],
          timestamp: new Date().toISOString(),
        }),
    });

    const enabled = await fetchPublicCalendarsModule(activeClient);
    expect(enabled.status).toBe('ENABLED');
    expect(enabled.items).toHaveLength(1);
    expect(enabled.items[0]?.id).toBe('cal-pub-1');

    const disabledClient = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_events_disabled',
      fetch: async () =>
        jsonResponse(
          {
            success: false,
            message: 'Module events is disabled for this tenant',
            data: { code: 'MODULE_DISABLED' },
            timestamp: new Date().toISOString(),
          },
          403,
        ),
    });

    const disabled = await fetchPublicCalendarsModule(disabledClient);
    expect(disabled.status).toBe('DISABLED');
    expect(disabled.items).toEqual([]);
  });

  it('fetchPublicWebCalendarsModule resolves calendars + whatsappMode and degrades cleanly on empty, 403 and suspended', async () => {
    const multiClient = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_events_public',
      fetch: async () =>
        jsonResponse({
          success: true,
          data: {
            whatsapp_mode: 'PER_CALENDAR',
            calendars: [
              {
                id: 'cal-1',
                name: 'Agenda Dra. Sofía',
                public_label: 'Dra. Sofía Morales',
                timezone: 'America/Santiago',
                slot_interval_minutes: 30,
                contact_phone: '+56911111111',
                display_order: 0,
              },
              {
                id: 'cal-2',
                name: 'Dr. Nicolás Herrera',
                public_label: null,
                timezone: 'America/Santiago',
                slot_interval_minutes: 45,
                contact_phone: null,
                display_order: 1,
              },
            ],
          },
          timestamp: new Date().toISOString(),
        }),
    });

    const loaded = await fetchPublicWebCalendarsModule(multiClient);
    expect(loaded.status).toBe('ENABLED');
    expect(loaded.whatsappMode).toBe('PER_CALENDAR');
    expect(loaded.items).toHaveLength(2);
    expect(loaded.items[0]).toMatchObject({
      id: 'cal-1',
      label: 'Dra. Sofía Morales',
      contact_phone: '+56911111111',
      slot_interval_minutes: 30,
    });
    expect(loaded.items[1]).toMatchObject({
      id: 'cal-2',
      label: 'Dr. Nicolás Herrera',
      contact_phone: null,
      slot_interval_minutes: 45,
    });

    const emptyClient = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_events_empty',
      fetch: async () =>
        jsonResponse({
          success: true,
          data: {
            whatsapp_mode: 'GENERAL',
            calendars: [],
          },
          timestamp: new Date().toISOString(),
        }),
    });
    const emptyRes = await fetchPublicWebCalendarsModule(emptyClient);
    expect(emptyRes.status).toBe('EMPTY');
    expect(emptyRes.whatsappMode).toBe('GENERAL');
    expect(emptyRes.items).toEqual([]);

    const disabledClient = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_events_disabled',
      fetch: async () =>
        jsonResponse(
          {
            success: false,
            message: 'Module events is disabled',
            data: { code: 'MODULE_DISABLED' },
            timestamp: new Date().toISOString(),
          },
          403,
        ),
    });
    const disabledRes = await fetchPublicWebCalendarsModule(disabledClient);
    expect(disabledRes.status).toBe('DISABLED');
    expect(disabledRes.items).toEqual([]);

    const suspendedRes = await fetchPublicWebCalendarsModule(multiClient, {
      siteStatus: { status: 'SUSPENDED', suspended: true, reason: 'UNAVAILABLE' },
    });
    expect(suspendedRes.status).toBe('SUSPENDED');
    expect(suspendedRes.items).toEqual([]);
  });
});
