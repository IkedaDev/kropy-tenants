import type { APIRoute } from 'astro';
import { handleBookingAvailabilityRequest } from '@kropy/astro-kit';
import { createRuntimeTenantClient } from '@kropy/astro-kit/cloudflare';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const viteEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const devEnv = viteEnv?.DEV ? viteEnv : undefined;
  const client = await createRuntimeTenantClient(locals, { devEnv });
  return handleBookingAvailabilityRequest(client, request);
};
