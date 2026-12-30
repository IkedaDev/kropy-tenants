import type { APIRoute } from "astro";
import { handleBookingAvailabilityRequest } from "@kropy/astro-kit";
import { createRuntimeTenantClient } from "@kropy/astro-kit/cloudflare";

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const devEnv = import.meta.env.DEV
    ? (import.meta.env as Record<string, unknown>)
    : undefined;
  const client = await createRuntimeTenantClient(locals, { devEnv });
  if (!client) {
    console.error(
      "[api/booking/availability] Missing runtime credentials (falling back)",
      {
        isDev: Boolean(import.meta.env.DEV),
      }
    );
  }
  return handleBookingAvailabilityRequest(client, request);
};
