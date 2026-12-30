import { createIkedaClient, type IkedaClient } from '@ikedadev/sdk';

interface CloudflareRuntimeLocals {
  runtime?: {
    env?: Record<string, string | undefined>;
  };
}

export interface ReadCloudflareRuntimeEnvOptions {
  /**
   * Optional fallback map provided by the host app during local Vite/Astro dev
   * (e.g. `import.meta.env.DEV ? import.meta.env : undefined`).
   * Keeps `@kropy/astro-kit` free of direct `import.meta.env` coupling.
   */
  devEnv?: Record<string, unknown>;
}

export interface CreateRuntimeTenantClientOptions extends ReadCloudflareRuntimeEnvOptions {
  timeoutMs?: number;
}

async function readFromCloudflareWorkersModule(key: string): Promise<string | undefined> {
  try {
    // Literal specifier allows Vite / `@astrojs/cloudflare@15` to resolve `cloudflare:workers`
    // in both `astro dev` (workerd) and production Workers, while falling back cleanly in Node/Vitest.
    // @ts-expect-error `cloudflare:workers` is a runtime-provided module inside Cloudflare Workers.
    const cfWorkers = (await import('cloudflare:workers')) as {
      env?: Record<string, string | undefined>;
    };
    const val = cfWorkers?.env?.[key]?.trim();
    if (val) return val;
  } catch {
    // Not executing inside Cloudflare Workers runtime (e.g. Node dev/test).
  }
  return undefined;
}

function readFromLocalsRuntimeEnv(locals: unknown, key: string): string | undefined {
  try {
    // In `@astrojs/cloudflare@15` (Astro 6/7), accessing `locals.runtime.env` invokes a getter
    // that throws an error instructing callers to use `cloudflare:workers`. Catch safely here
    // while keeping compatibility with plain-object mocks in unit tests.
    const runtimeEnv = (locals as CloudflareRuntimeLocals | undefined)?.runtime?.env;
    const fromRuntime = runtimeEnv?.[key]?.trim();
    if (fromRuntime) return fromRuntime;
  } catch {
    // Ignore Astro 6/7 removed `locals.runtime.env` getter error and fall through.
  }
  return undefined;
}

/**
 * Unified server-only runtime secret reader for Astro 7 + `@astrojs/cloudflare@^15`.
 *
 * Resolution order:
 * 1. `import('cloudflare:workers').env[key]` (Cloudflare Workers runtime / Astro 7)
 * 2. `locals.runtime.env[key]` (legacy/test adapter injection, guarded against Astro 6/7 throwing getter)
 * 3. `process.env[key]` (Node prerender / local dev / tests)
 * 4. `options.devEnv[key]` (explicit dev fallback passed by caller)
 */
export async function readCloudflareRuntimeEnv(
  locals: unknown,
  key: string,
  options: ReadCloudflareRuntimeEnvOptions = {},
): Promise<string | undefined> {
  const fromCfWorkers = await readFromCloudflareWorkersModule(key);
  if (fromCfWorkers) return fromCfWorkers;

  const fromRuntime = readFromLocalsRuntimeEnv(locals, key);
  if (fromRuntime) return fromRuntime;

  const nodeProcess = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  const fromProcess = nodeProcess?.env?.[key]?.trim();
  if (fromProcess) return fromProcess;

  const rawDev = options.devEnv?.[key];
  if (typeof rawDev === 'string' && rawDev.trim()) {
    return rawDev.trim();
  }

  return undefined;
}

/**
 * Builds an isolated per-request `IkedaClient` for Cloudflare Workers SSR endpoints
 * (`prerender = false`). Wraps `globalThis.fetch` to avoid `TypeError: Illegal invocation`
 * inside `workerd`.
 */
export async function createRuntimeTenantClient(
  locals: unknown,
  options: CreateRuntimeTenantClientOptions = {},
): Promise<IkedaClient | null> {
  const [baseUrl, apiKey] = await Promise.all([
    readCloudflareRuntimeEnv(locals, 'IKEDA_API_URL', options),
    readCloudflareRuntimeEnv(locals, 'IKEDA_API_KEY', options),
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
    timeoutMs: options.timeoutMs ?? 8_000,
  });
}
