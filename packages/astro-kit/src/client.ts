import { createIkedaClient, type IkedaRoutingConfig } from '@ikedadev/sdk';
import type { TenantClient, TenantClientConfig } from './types.js';

/**
 * Creates a fresh, isolated TenantClient wrapping `@ikedadev/sdk`'s `createIkedaClient`.
 * Never reads environment variables and never stores module-level singletons.
 */
export function createTenantClient(config: TenantClientConfig): TenantClient {
  const apiKey = config.apiKey?.trim();
  if (!apiKey) {
    throw new Error('[astro-kit] createTenantClient requires a non-empty apiKey.');
  }

  let routing: IkedaRoutingConfig;
  if (config.mode === 'microservices') {
    if (!config.serviceUrls || Object.keys(config.serviceUrls).length === 0) {
      throw new Error(
        '[astro-kit] createTenantClient in microservices mode requires non-empty serviceUrls.',
      );
    }
    routing = {
      mode: 'microservices',
      urls: config.serviceUrls,
    };
  } else {
    const baseUrl = config.baseUrl?.trim();
    if (!baseUrl) {
      throw new Error('[astro-kit] createTenantClient in monolith mode requires a baseUrl.');
    }
    routing = {
      mode: 'monolith',
      baseUrl,
    };
  }

  // En Cloudflare Workers (`workerd`), pasar `globalThis.fetch` sin enlazar a `globalThis`
  // lanza `TypeError: Illegal invocation` cuando el SDK lo llama como `this.fetchImpl(...)`.
  const safeFetch: typeof globalThis.fetch =
    config.fetch ?? ((input, init) => globalThis.fetch(input, init));

  const sdk = createIkedaClient({
    routing,
    auth: {
      type: 'apiKey',
      apiKey,
    },
    timeoutMs: config.timeoutMs,
    fetch: safeFetch,
  });

  const tenantId = config.tenantId?.trim() || undefined;
  return Object.freeze({ sdk, tenantId });
}
