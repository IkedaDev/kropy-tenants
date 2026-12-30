const WORKER_NAME_REGEX = /^[a-z0-9][a-z0-9-]{0,62}$/;
const DEFAULT_LOCAL_WORKER_NAME = 'anami-web';

function resolveWorkerName(): string {
  const raw = process.env.CLOUDFLARE_WORKER_NAME?.trim();
  const isCi = Boolean(process.env.CI || process.env.WORKERS_CI);
  const isDemoBuild =
    process.env.KROPY_DEMO_BUILD === '1' || process.env.KROPY_STATIC_DEMO === '1';

  if (raw) {
    if (!WORKER_NAME_REGEX.test(raw)) {
      throw new Error(
        `[cloudflare.config] Invalid CLOUDFLARE_WORKER_NAME "${raw}". Must match ${WORKER_NAME_REGEX.source}.`,
      );
    }
    return raw;
  }

  if (isCi && !isDemoBuild) {
    throw new Error(
      '[cloudflare.config] CLOUDFLARE_WORKER_NAME is required in CI / Cloudflare Workers Builds (fail-closed to prevent overwriting the wrong Worker).',
    );
  }

  return DEFAULT_LOCAL_WORKER_NAME;
}

export default {
  worker: {
    name: resolveWorkerName(),
    compatibilityDate: '2026-12-18',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    env: {
      IKEDA_TENANT_SLUG: {
        type: 'text',
        value: 'anami-masoterapia',
      },
    },
    assets: {
      notFoundHandling: 'none',
    },
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      logs: {
        enabled: true,
        headSamplingRate: 0.1,
        persist: true,
        invocationLogs: false,
      },
      traces: {
        enabled: false,
      },
    },
  },
};
