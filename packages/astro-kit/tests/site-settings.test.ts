import { describe, expect, it, vi } from 'vitest';
import { IkedaApiError } from '@ikedadev/sdk';
import {
  buildSafeCssVarsRule,
  fetchSiteSettings,
  resolveSiteSettings,
  sanitizeHexColor,
  type SiteSettings,
  type SiteSettingsBlueprint,
} from '../src/site-settings.js';
import type { SiteStatus, TenantClient } from '../src/types.js';

const ACTIVE_STATUS: SiteStatus = {
  status: 'ACTIVE',
  suspended: false,
  reason: null,
  isDemoMode: false,
};

const SUSPENDED_STATUS: SiteStatus = {
  status: 'SUSPENDED',
  suspended: true,
  reason: 'UNAVAILABLE',
  rawReason: 'BILLING',
  isDemoMode: false,
};

const SAMPLE_BLUEPRINT_SETTINGS: SiteSettingsBlueprint = {
  template_id: 'portfolio/minimal',
  schema_version: 1,
  schema: [
    {
      key: 'theme_preset',
      label: 'Estilo base',
      group: 'Apariencia',
      type: 'select',
      options: [
        { value: 'minimal-light', label: 'Claro' },
        { value: 'minimal-dark', label: 'Oscuro' },
        { value: 'minimal-classic', label: 'Clásico' },
      ],
      default: 'minimal-light',
    },
    {
      key: 'accent_color',
      label: 'Color de acento',
      group: 'Colores',
      type: 'color',
      default: '#1D4D4F',
    },
    {
      key: 'favicon_url',
      label: 'Favicon',
      group: 'Identidad',
      type: 'image',
    },
    {
      key: 'show_theme_toggle',
      label: 'Mostrar selector de tema',
      group: 'Interfaz',
      type: 'boolean',
      default: true,
    },
  ],
  values: {
    theme_preset: 'minimal-light',
    accent_color: '#1D4D4F',
    show_theme_toggle: true,
  },
};

function createMockClient(getSiteSettingsImpl: ReturnType<typeof vi.fn>): TenantClient {
  return {
    tenantId: 't-1',
    sdk: {
      content: {
        getSiteSettings: getSiteSettingsImpl,
      },
    } as unknown as TenantClient['sdk'],
  };
}

describe('sanitizeHexColor', () => {
  it('accepts strict 3- and 6-digit hex colors', () => {
    expect(sanitizeHexColor('#fff')).toBe('#fff');
    expect(sanitizeHexColor('  #1D4D4F  ')).toBe('#1D4D4F');
    expect(sanitizeHexColor('#0ea5e9')).toBe('#0ea5e9');
  });

  it('rejects CSS injection payloads and non-hex colors', () => {
    expect(sanitizeHexColor('#1D4D4F; } body { display: none; }')).toBeNull();
    expect(sanitizeHexColor('rgb(255, 0, 0)')).toBeNull();
    expect(sanitizeHexColor('red')).toBeNull();
    expect(sanitizeHexColor('#12345')).toBeNull();
    expect(sanitizeHexColor('#12345678')).toBeNull();
    expect(sanitizeHexColor(123)).toBeNull();
  });
});

describe('fetchSiteSettings', () => {
  it('makes zero HTTP requests when client is null (demo mode)', async () => {
    const res = await fetchSiteSettings(null, { siteStatus: ACTIVE_STATUS });
    expect(res).toBeNull();
  });

  it('makes zero HTTP requests when tenant is suspended', async () => {
    const spy = vi.fn();
    const client = createMockClient(spy);
    const res = await fetchSiteSettings(client, { siteStatus: SUSPENDED_STATUS });
    expect(res).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('returns null gracefully on 401, 403 MODULE_DISABLED, or network error', async () => {
    const err401 = new IkedaApiError({
      message: 'Unauthorized',
      status: 401,
      code: 'UNAUTHORIZED',
    });
    const err403 = new IkedaApiError({
      message: 'Disabled',
      status: 403,
      code: 'MODULE_DISABLED',
    });

    const c401 = createMockClient(vi.fn().mockRejectedValue(err401));
    const c403 = createMockClient(vi.fn().mockRejectedValue(err403));
    const cNet = createMockClient(vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    expect(await fetchSiteSettings(c401, { siteStatus: ACTIVE_STATUS })).toBeNull();
    expect(await fetchSiteSettings(c403, { siteStatus: ACTIVE_STATUS })).toBeNull();
    expect(await fetchSiteSettings(cNet, { siteStatus: ACTIVE_STATUS })).toBeNull();
  });

  it('returns remote SiteSettings data when API responds 200', async () => {
    const payload: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/minimal',
      schema_version: 1,
      settings_schema: SAMPLE_BLUEPRINT_SETTINGS.schema,
      values: { theme_preset: 'minimal-dark', accent_color: '#2563EB' },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const client = createMockClient(
      vi.fn().mockResolvedValue({ notModified: false, data: payload }),
    );

    const res = await fetchSiteSettings(client, { siteStatus: ACTIVE_STATUS });
    expect(res).toEqual(payload);
  });
});

describe('resolveSiteSettings', () => {
  it('applies strict precedence: API values -> envFallbacks -> blueprint defaults', () => {
    const remote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/minimal',
      schema_version: 1,
      settings_schema: SAMPLE_BLUEPRINT_SETTINGS.schema,
      values: {
        accent_color: '#2563EB',
        show_theme_toggle: false,
      },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const resolved = resolveSiteSettings(SAMPLE_BLUEPRINT_SETTINGS, remote, {
      envFallbacks: {
        theme_preset: 'minimal-dark',
        accent_color: '#000000',
      },
    });

    expect(resolved).toEqual({
      theme_preset: 'minimal-dark', // from envFallbacks (absent in API)
      accent_color: '#2563EB', // from API (overrides env + default)
      favicon_url: null, // omitted in all levels
      show_theme_toggle: false, // from API (overrides default true)
    });
  });

  it('falls back safely when API returns invalid/malicious values', () => {
    const remote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/minimal',
      schema_version: 1,
      settings_schema: SAMPLE_BLUEPRINT_SETTINGS.schema,
      values: {
        theme_preset: 'evil-theme" onclick="alert(1)',
        accent_color: '#fff; background: url(javascript:alert(1))',
        favicon_url: 'javascript:alert(1)',
        show_theme_toggle: 'not-a-boolean',
      },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const resolved = resolveSiteSettings(SAMPLE_BLUEPRINT_SETTINGS, remote, {
      envFallbacks: { theme_preset: 'minimal-classic' },
    });

    expect(resolved).toEqual({
      theme_preset: 'minimal-classic',
      accent_color: '#1D4D4F',
      favicon_url: null,
      show_theme_toggle: true,
    });
  });

  it('accepts valid https:// favicon_url and rejects data: or protocol-relative URLs', () => {
    const validRemote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'portfolio/minimal',
      schema_version: 1,
      settings_schema: SAMPLE_BLUEPRINT_SETTINGS.schema,
      values: { favicon_url: 'https://cdn.kropy.cl/tenants/t1/favicon.png' },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const invalidRemote: SiteSettings = {
      ...validRemote,
      values: { favicon_url: '//evil.example.com/x.ico' },
    };

    expect(resolveSiteSettings(SAMPLE_BLUEPRINT_SETTINGS, validRemote).favicon_url).toBe(
      'https://cdn.kropy.cl/tenants/t1/favicon.png',
    );
    expect(resolveSiteSettings(SAMPLE_BLUEPRINT_SETTINGS, invalidRemote).favicon_url).toBeNull();
  });

  it('sanitizes textarea and text fields respecting Unicode codepoint max_length', () => {
    const bpWithText: SiteSettingsBlueprint = {
      template_id: 'base',
      schema_version: 1,
      schema: [
        {
          key: 'seo_default_title',
          label: 'Título',
          group: 'SEO',
          type: 'text',
          max_length: 5,
          default: 'Base',
        },
        {
          key: 'seo_default_description',
          label: 'Descripción',
          group: 'SEO',
          type: 'textarea',
          max_length: 6,
          default: 'Desc',
        },
      ],
      values: {
        seo_default_title: 'Base',
        seo_default_description: 'Desc',
      },
    };

    const remote: SiteSettings = {
      tenant_id: 't-1',
      template_id: 'base',
      schema_version: 1,
      settings_schema: bpWithText.schema,
      values: {
        // Surrogate-pair emojis count as 1 codepoint each with Array.from()
        seo_default_title: '  🚀✨HolaMundo  ',
        seo_default_description: '  📸🌿123456789  ',
      },
      updated_by: null,
      created_at: null,
      updated_at: null,
    };

    const resolved = resolveSiteSettings(bpWithText, remote);
    expect(resolved.seo_default_title).toBe('🚀✨Hol');
    expect(resolved.seo_default_description).toBe('📸🌿1234');
  });
});

describe('buildSafeCssVarsRule', () => {
  it('emits high-specificity selector and drops unsafe keys/values', () => {
    const css = buildSafeCssVarsRule({
      '--accent': '#2563EB',
      '--accent-hover': 'color-mix(in srgb, #2563EB 84%, black)',
      'bad-name': '#fff',
      '--evil': '#fff; } body { display: none }',
      '--empty': null,
    });

    expect(css).toBe(
      'html:root[data-theme][data-color-mode], html:root[data-theme], html:root { --accent: #2563EB; --accent-hover: color-mix(in srgb, #2563EB 84%, black); }',
    );
  });

  it('returns null when no valid variables remain', () => {
    expect(buildSafeCssVarsRule({ '--evil': 'url(javascript:alert(1))' })).toBeNull();
  });
});
