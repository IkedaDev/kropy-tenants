import { describe, expect, it } from 'vitest';
import { createTenantClient, resolveSiteStatus } from '../src/index.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeClientWithStatus(
  statusPayload: { status: string; primary_reason?: string | null; reasons?: string[] },
  httpStatus = 200,
) {
  const mockFetch: typeof globalThis.fetch = async () =>
    jsonResponse(
      {
        success: httpStatus >= 200 && httpStatus < 300,
        data: statusPayload,
        timestamp: new Date().toISOString(),
      },
      httpStatus,
    );

  return createTenantClient({
    baseUrl: 'https://api.example.test',
    apiKey: 'sk_test_tenant_key_123',
    tenantId: '11111111-1111-4111-8111-111111111111',
    fetch: mockFetch,
  });
}

describe('resolveSiteStatus', () => {
  it('returns ACTIVE with isDemoMode=true when client is null in local dev', async () => {
    const status = await resolveSiteStatus(null, { isProd: false });
    expect(status).toEqual({
      status: 'ACTIVE',
      suspended: false,
      reason: null,
      rawReason: null,
      isDemoMode: true,
    });
  });

  it('returns SUSPENDED (UNAVAILABLE) when client is null in production', async () => {
    const status = await resolveSiteStatus(null, { isProd: true });
    expect(status.status).toBe('SUSPENDED');
    expect(status.suspended).toBe(true);
    expect(status.reason).toBe('UNAVAILABLE');
    expect(status.isDemoMode).toBe(false);
  });

  it('returns ACTIVE when backend reports ACTIVE', async () => {
    const client = makeClientWithStatus({
      status: 'ACTIVE',
      primary_reason: null,
      reasons: [],
    });

    const status = await resolveSiteStatus(client, { cache: false });
    expect(status.status).toBe('ACTIVE');
    expect(status.suspended).toBe(false);
    expect(status.reason).toBeNull();
  });

  it('returns SUSPENDED with reason MAINTENANCE when backend reports MAINTENANCE', async () => {
    const client = makeClientWithStatus({
      status: 'SUSPENDED',
      primary_reason: 'MAINTENANCE',
      reasons: ['MAINTENANCE'],
    });

    const status = await resolveSiteStatus(client, { cache: false });
    expect(status.status).toBe('SUSPENDED');
    expect(status.suspended).toBe(true);
    expect(status.reason).toBe('MAINTENANCE');
  });

  it.each(['BILLING', 'ADMIN', 'ABUSE', 'UNKNOWN'])(
    'normalizes %s suspension reason to neutral UNAVAILABLE (never exposing internal reason)',
    async (internalReason) => {
      const client = makeClientWithStatus({
        status: 'SUSPENDED',
        primary_reason: internalReason,
        reasons: [internalReason],
      });

      const status = await resolveSiteStatus(client, { cache: false });
      expect(status.status).toBe('SUSPENDED');
      expect(status.suspended).toBe(true);
      expect(status.reason).toBe('UNAVAILABLE');
      expect(status.rawReason).toBe(internalReason);
    },
  );

  it('treats 401 Unauthorized as SUSPENDED with neutral UNAVAILABLE reason', async () => {
    const mockFetch: typeof globalThis.fetch = async () =>
      jsonResponse(
        {
          success: false,
          message: 'Invalid API key',
          data: null,
          timestamp: new Date().toISOString(),
        },
        401,
      );

    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_revoked_key',
      fetch: mockFetch,
    });

    const status = await resolveSiteStatus(client, { cache: false });
    expect(status.status).toBe('SUSPENDED');
    expect(status.suspended).toBe(true);
    expect(status.reason).toBe('UNAVAILABLE');
  });

  it('does not falsely suspend site on transient 500 error', async () => {
    const mockFetch: typeof globalThis.fetch = async () =>
      jsonResponse(
        {
          success: false,
          message: 'Internal server error',
          data: null,
          timestamp: new Date().toISOString(),
        },
        500,
      );

    const client = createTenantClient({
      baseUrl: 'https://api.example.test',
      apiKey: 'sk_valid_key',
      fetch: mockFetch,
    });

    const status = await resolveSiteStatus(client, { cache: false });
    expect(status.status).toBe('ACTIVE');
    expect(status.suspended).toBe(false);
  });
});
