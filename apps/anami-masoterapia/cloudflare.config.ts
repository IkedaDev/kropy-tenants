export default {
  worker: {
    name: 'anami-web',
    compatibilityDate: '2026-12-18',
    compatibilityFlags: ['nodejs_compat'],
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
