import type { APIRoute } from "astro";
import { handlePublicOfferQuote } from "@kropy/astro-kit";
import { buildRuntimeIkedaClient } from "../../../lib/customer-runtime";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const client = await buildRuntimeIkedaClient(locals);
  if (!client) {
    console.error("[api/offers/quote] Missing runtime credentials (falling back)", {
      isDev: Boolean(import.meta.env.DEV),
    });
  }
  return handlePublicOfferQuote(client, request);
};
