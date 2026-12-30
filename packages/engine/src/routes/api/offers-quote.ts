import type { APIRoute } from 'astro';
import { handlePublicOfferQuote } from '@kropy/astro-kit';
import { createRuntimeTenantClient } from '@kropy/astro-kit/cloudflare';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const viteEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const devEnv = viteEnv?.DEV ? viteEnv : undefined;
  const client = await createRuntimeTenantClient(locals, { devEnv });
  return handlePublicOfferQuote(client, request);
};
