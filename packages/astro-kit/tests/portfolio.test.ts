import { describe, expect, it } from 'vitest';
import {
  createTenantClient,
  extractPortfolioContent,
  fetchBlogArticles,
  fetchBlogModule,
  fetchGalleries,
  fetchGalleriesModule,
  fetchSiteSections,
  resolveSiteStatus,
  type SiteSection,
  type SiteSectionsMap,
} from '../src/index.js';

function makeSection(key: string, title: string, content: Record<string, unknown>): SiteSection {
  return {
    id: `sec-${key}`,
    section_key: key,
    title,
    description: null,
    display_order: 1,
    content,
    published_at: '2026-01-01T00:00:00Z',
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('extractPortfolioContent', () => {
  it('parses a complete 6-section portfolio and preserves internal anchors on primaryCtaHref', () => {
    const sections: SiteSectionsMap = {
      hero: makeSection('hero', 'Camila Rojas', {
        name: 'Camila Rojas',
        role: 'Ingeniera de Software Jr.',
        headline: 'Construyo interfaces rápidas y accesibles',
        summary: 'Recién egresada apasionada por TypeScript y sistemas distribuidos.',
        avatarUrl: 'https://cdn.example.com/camila.webp',
        location: 'Santiago, Chile',
        availableForWork: true,
        availabilityLabel: 'Disponible para trabajar',
        cvUrl: 'https://cdn.example.com/cv-camila.pdf',
        primaryCtaLabel: 'Ver proyectos',
        primaryCtaHref: '#proyectos',
      }),
      about: makeSection('about', 'Sobre mí', {
        bodyHtml: { html: '<p>Titulada con distinción máxima.</p>' },
        highlights: [{ text: 'Ayudante de Algoritmos' }, 'Beca de Excelencia'],
        socialLinks: [
          { platform: 'github', label: 'GitHub', url: 'https://github.com/camilarojas' },
          { platform: 'evil', label: 'XSS', url: 'javascript:alert(1)' },
        ],
      }),
      projects: makeSection('projects', 'Proyectos', {
        subtitle: 'Selección reciente',
        items: [
          {
            title: 'Kropy Analytics',
            summary: 'Dashboard en tiempo real',
            role: 'Frontend Lead',
            period: '2026',
            imageUrl: 'https://cdn.example.com/proj.webp',
            tags: 'Astro, TypeScript, Cloudflare',
            demoUrl: 'https://demo.example.com',
            repoUrl: 'https://github.com/camilarojas/kropy-analytics',
            featured: true,
          },
        ],
      }),
      experience: makeSection('experience', 'Trayectoria', {
        items: [
          {
            role: 'Práctica Profesional',
            organization: 'IkedaDev',
            period: '2025 – 2026',
            location: 'Remoto',
            summary: 'Desarrollo de componentes accesibles.',
            type: 'work',
          },
          {
            role: 'Ingeniería Civil en Informática',
            organization: 'Universidad Técnica',
            period: '2021 – 2025',
            type: 'education',
          },
        ],
      }),
      skills: makeSection('skills', 'Habilidades', {
        groups: [
          { category: 'Frontend', items: ['TypeScript', 'Astro', 'CSS'] },
          { category: 'Cloud', items: 'Cloudflare Workers, GitHub Actions' },
        ],
      }),
      contact: makeSection('contact', 'Contacto', {
        subtitle: 'Hablemos sobre oportunidades',
        email: 'camila@example.com',
        phone: '+56 9 1111 2222',
        whatsappUrl: 'https://wa.me/56911112222',
        linkedinUrl: 'https://linkedin.com/in/camilarojas',
        githubUrl: 'https://github.com/camilarojas',
        location: 'Santiago, Chile',
      }),
    };

    const parsed = extractPortfolioContent(sections);

    expect(parsed.hero?.name).toBe('Camila Rojas');
    expect(parsed.hero?.primaryCtaHref).toBe('#proyectos');
    expect(parsed.hero?.cvUrl).toBe('https://cdn.example.com/cv-camila.pdf');
    expect(parsed.hero?.availableForWork).toBe(true);

    expect(parsed.about?.bodyHtml).toBe('<p>Titulada con distinción máxima.</p>');
    expect(parsed.about?.highlights).toEqual(['Ayudante de Algoritmos', 'Beca de Excelencia']);
    expect(parsed.about?.socialLinks).toEqual([
      { platform: 'github', label: 'GitHub', url: 'https://github.com/camilarojas' },
    ]);

    expect(parsed.projects?.items[0]?.tags).toEqual(['Astro', 'TypeScript', 'Cloudflare']);
    expect(parsed.experience?.items).toHaveLength(2);
    expect(parsed.experience?.items[1]?.type).toBe('education');
    expect(parsed.skills?.groups).toHaveLength(2);
    expect(parsed.skills?.groups[1]?.items).toEqual(['Cloudflare Workers', 'GitHub Actions']);
    expect(parsed.contact?.email).toBe('camila@example.com');
  });

  it('rejects unsafe URLs (javascript:, data:, //...) and supports section.body_html fallback', () => {
    const aboutSection = makeSection('about', 'Bio', {}) as SiteSection & { body_html?: string };
    aboutSection.body_html = '<p>Contenido desde body_html</p>';

    const sections: SiteSectionsMap = {
      hero: makeSection('hero', 'Usuario Demo', {
        primaryCtaLabel: 'Contacto',
        primaryCtaHref: 'javascript:alert(1)',
        cvUrl: 'data:text/html,<script>alert(1)</script>',
        avatarUrl: '//evil.example.com/pic.png',
      }),
      about: aboutSection,
      projects: makeSection('projects', 'Proyectos', {
        items: [
          {
            title: 'Proyecto Seguro',
            demoUrl: 'javascript:void(0)',
            repoUrl: '//evil.example.com/repo',
            imageUrl: 'data:image/svg+xml,<svg/>',
          },
        ],
      }),
      contact: makeSection('contact', 'Contacto', {
        whatsappUrl: 'javascript:alert(1)',
        linkedinUrl: 'https://linkedin.com/in/safe',
        githubUrl: 'data:text/plain,hack',
      }),
    };

    const parsed = extractPortfolioContent(sections);

    expect(parsed.hero?.primaryCtaHref).toBeNull();
    expect(parsed.hero?.cvUrl).toBeNull();
    expect(parsed.hero?.avatarUrl).toBeNull();
    expect(parsed.about?.bodyHtml).toBe('<p>Contenido desde body_html</p>');
    expect(parsed.projects?.items[0]?.demoUrl).toBeNull();
    expect(parsed.projects?.items[0]?.repoUrl).toBeNull();
    expect(parsed.projects?.items[0]?.imageUrl).toBeNull();
    expect(parsed.contact?.whatsappUrl).toBeNull();
    expect(parsed.contact?.githubUrl).toBeNull();
    expect(parsed.contact?.linkedinUrl).toBe('https://linkedin.com/in/safe');
    expect(parsed.experience).toBeNull();
    expect(parsed.skills).toBeNull();
  });

  it('returns nulls cleanly when sections map is empty', () => {
    expect(extractPortfolioContent({})).toEqual({
      hero: null,
      about: null,
      projects: null,
      experience: null,
      skills: null,
      contact: null,
    });
  });
});

describe('Module downgrade resilience (ACTIVE tenant + 403 MODULE_DISABLED on gallery)', () => {
  it('keeps site ACTIVE while gallery downgrades to DISABLED and blog/sections continue working', async () => {
    const mockFetch: typeof globalThis.fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes('/v1/tenants/me/status')) {
        return jsonResponse({
          success: true,
          data: { status: 'ACTIVE', primary_reason: null, reasons: [] },
          timestamp: new Date().toISOString(),
        });
      }

      if (url.includes('/v1/galleries')) {
        return jsonResponse(
          {
            success: false,
            message: 'Gallery module disabled for tenant',
            data: { code: 'MODULE_DISABLED' },
            timestamp: new Date().toISOString(),
          },
          403,
        );
      }

      if (url.includes('/v1/sections')) {
        return jsonResponse({
          success: true,
          data: [
            {
              id: 'sec-hero',
              tenant_id: 't1',
              section_key: 'hero',
              title: 'Camila Rojas',
              description: null,
              display_order: 1,
              fields_schema: [],
              content: { name: 'Camila Rojas', primaryCtaHref: '#contacto' },
              status: 'PUBLISHED',
              is_structure_locked: true,
              published_at: '2026-01-01T00:00:00Z',
              updated_by: null,
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              deleted_at: null,
            },
          ],
          timestamp: new Date().toISOString(),
        });
      }

      if (url.includes('/v1/articles/search')) {
        return jsonResponse({
          success: true,
          data: [
            {
              id: 'art-1',
              tenant_id: 't1',
              category_id: null,
              tags: [],
              slug: 'mi-primer-articulo',
              title: 'Mi primer artículo',
              excerpt: 'Resumen breve',
              content_json: {},
              content_html: '<p>Hola</p>',
              cover_image_url: null,
              status: 'PUBLISHED',
              published_at: '2026-02-01T00:00:00Z',
              scheduled_for: null,
              author_id: null,
              author_name_snapshot: 'Camila',
              word_count: 100,
              reading_time_minutes: 1,
              seo: { noindex: false },
              metadata: {},
              created_at: '2026-02-01T00:00:00Z',
              updated_at: '2026-02-01T00:00:00Z',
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
        });
      }

      return jsonResponse({ success: false, message: 'Not found', data: null, timestamp: '' }, 404);
    };

    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_active_downgraded_gallery',
      fetch: mockFetch,
    });

    const siteStatus = await resolveSiteStatus(client, { cache: false, isProd: true });
    expect(siteStatus.status).toBe('ACTIVE');
    expect(siteStatus.suspended).toBe(false);

    const [sections, galleries, galleryMod, articles, blogMod] = await Promise.all([
      fetchSiteSections(client, { siteStatus }),
      fetchGalleries(client, { siteStatus }),
      fetchGalleriesModule(client, { siteStatus }),
      fetchBlogArticles(client, { siteStatus }),
      fetchBlogModule(client, { siteStatus }),
    ]);

    expect(galleries).toEqual([]);
    expect(galleryMod).toEqual({ status: 'DISABLED', items: [] });

    expect(sections.hero?.title).toBe('Camila Rojas');
    expect(articles).toHaveLength(1);
    expect(blogMod.status).toBe('ENABLED');
    expect(blogMod.items).toHaveLength(1);
  });
});
