import type { APIRoute } from "astro";
import { handlePublicOfferQuote } from "@kropy/astro-kit";
import { createRuntimeTenantClient } from "@kropy/astro-kit/cloudflare";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const devEnv = import.meta.env.DEV
    ? (import.meta.env as Record<string, unknown>)
    : undefined;
  const client = await createRuntimeTenantClient(locals, { devEnv });
  if (!client) {
    console.error("[api/offers/quote] Missing runtime credentials (falling back)", {
      isDev: Boolean(import.meta.env.DEV),
    });
  }
  return handlePublicOfferQuote(client, request);
};
