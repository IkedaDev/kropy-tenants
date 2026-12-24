export default {
  worker: {
    name: 'kropy-tpl-services-meadow',
    compatibilityDate: '2026-12-18',
    compatibilityFlags: ['nodejs_compat'],
    assets: {
      notFoundHandling: '404-page',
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
