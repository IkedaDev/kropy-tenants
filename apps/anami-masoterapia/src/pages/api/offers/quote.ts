import type { APIRoute } from "astro";
import { createIkedaClient, type IkedaClient } from "@ikedadev/sdk";
import { handlePublicOfferQuote } from "@kropy/astro-kit";

export const prerender = false;

interface CloudflareRuntimeLocals {
  runtime?: {
    env?: Record<string, string | undefined>;
  };
}

function readRuntimeEnv(
  locals: unknown,
  key: "IKEDA_API_URL" | "IKEDA_API_KEY"
): string | undefined {
  const runtimeEnv = (locals as CloudflareRuntimeLocals | undefined)?.runtime?.env;
  const fromRuntime = runtimeEnv?.[key]?.trim();
  if (fromRuntime) return fromRuntime;

  const fromProcess =
    typeof process !== "undefined" ? process.env[key]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  return undefined;
}

function buildRuntimeClient(locals: unknown): IkedaClient | null {
  const baseUrl = readRuntimeEnv(locals, "IKEDA_API_URL");
  const apiKey = readRuntimeEnv(locals, "IKEDA_API_KEY");
  if (!baseUrl || !apiKey) return null;

  return createIkedaClient({
    routing: {
      mode: "monolith",
      baseUrl,
    },
    auth: {
      type: "apiKey",
      apiKey,
    },
    timeoutMs: 8_000,
  });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const client = buildRuntimeClient(locals);
  return handlePublicOfferQuote(client, request);
};
