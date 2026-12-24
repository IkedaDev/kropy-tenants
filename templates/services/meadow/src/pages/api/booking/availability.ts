import type { APIRoute } from 'astro';
import { createIkedaClient, type IkedaClient } from '@ikedadev/sdk';
import { handleBookingAvailabilityRequest } from '@kropy/astro-kit';

export const prerender = false;

interface CloudflareRuntimeLocals {
  runtime?: {
    env?: Record<string, string | undefined>;
  };
}

async function readCloudflareWorkersEnv(
  key: 'IKEDA_API_URL' | 'IKEDA_API_KEY',
): Promise<string | undefined> {
  try {
    const cfWorkers = (await import('cloudflare:workers')) as {
      env?: Record<string, string | undefined>;
    };
    const val = cfWorkers?.env?.[key]?.trim();
    if (val) return val;
  } catch {
    // Not running inside Cloudflare Workers runtime (e.g. local Node dev)
  }
  return undefined;
}

async function readRuntimeEnv(
  locals: unknown,
  key: 'IKEDA_API_URL' | 'IKEDA_API_KEY',
): Promise<string | undefined> {
  const fromCfWorkers = await readCloudflareWorkersEnv(key);
  if (fromCfWorkers) return fromCfWorkers;

  const runtimeEnv = (locals as CloudflareRuntimeLocals | undefined)?.runtime?.env;
  const fromRuntime = runtimeEnv?.[key]?.trim();
  if (fromRuntime) return fromRuntime;

  const fromProcess =
    typeof process !== 'undefined' ? process.env[key]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  if (import.meta.env.DEV) {
    const fromViteDev = (import.meta.env[key] as string | undefined)?.trim();
    if (fromViteDev) return fromViteDev;
  }

  return undefined;
}

async function buildRuntimeClient(locals: unknown): Promise<IkedaClient | null> {
  const [baseUrl, apiKey] = await Promise.all([
    readRuntimeEnv(locals, 'IKEDA_API_URL'),
    readRuntimeEnv(locals, 'IKEDA_API_KEY'),
  ]);

  if (!baseUrl || !apiKey) {
    return null;
  }

  return createIkedaClient({
    routing: {
      mode: 'monolith',
      baseUrl,
    },
    auth: {
      type: 'apiKey',
      apiKey,
    },
    fetch: (input, init) => globalThis.fetch(input, init),
    timeoutMs: 8_000,
  });
}

export const GET: APIRoute = async ({ request, locals }) => {
  const client = await buildRuntimeClient(locals);
  return handleBookingAvailabilityRequest(client, request);
};
