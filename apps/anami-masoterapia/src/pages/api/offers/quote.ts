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

  // En `astro dev` local (Vite), `.env` se expone vía `import.meta.env` y no en `locals.runtime.env`.
  if (import.meta.env.DEV) {
    const fromViteDev = (import.meta.env[key] as string | undefined)?.trim();
    if (fromViteDev) return fromViteDev;
  }

  return undefined;
}

function buildRuntimeClient(locals: unknown): IkedaClient | null {
  const baseUrl = readRuntimeEnv(locals, "IKEDA_API_URL");
  const apiKey = readRuntimeEnv(locals, "IKEDA_API_KEY");
  if (!baseUrl || !apiKey) {
    const runtimeEnv = (locals as CloudflareRuntimeLocals | undefined)?.runtime?.env;
    console.error("[api/offers/quote] Missing runtime credentials (falling back)", {
      hasApiUrl: Boolean(baseUrl),
      hasApiKey: Boolean(apiKey),
      hasCloudflareRuntimeEnv: Boolean(runtimeEnv),
      isDev: Boolean(import.meta.env.DEV),
    });
    return null;
  }

  return createIkedaClient({
    routing: {
      mode: "monolith",
      baseUrl,
    },
    auth: {
      type: "apiKey",
      apiKey,
    },
    // En Cloudflare Workers (`workerd`), invocar `globalThis.fetch` como método de otra instancia
    // (`this.fetchImpl(...)` en el SDK) lanza `TypeError: Illegal invocation`.
    fetch: (input, init) => globalThis.fetch(input, init),
    timeoutMs: 8_000,
  });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const client = buildRuntimeClient(locals);
  return handlePublicOfferQuote(client, request);
};
