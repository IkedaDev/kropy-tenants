import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sitemap from '@astrojs/sitemap';
import type { AstroIntegration } from 'astro';
import { validateSiteManifest, type SiteManifest } from '@kropy/astro-kit';
import { discoverOverrides } from './overrides.js';
import type {
  KropyIntegrationOptions,
  KropyOverridesMap,
  SsrEndpointGateInput,
} from './types.js';

export const VIRTUAL_SITE_CONFIG_ID = 'virtual:kropy/site-config';
const RESOLVED_VIRTUAL_SITE_CONFIG_ID = `\0${VIRTUAL_SITE_CONFIG_ID}`;

const SSR_ENDPOINT_ENTRYPOINTS: Record<string, string> = {
  '/api/offers/quote': '@kropy/engine/routes/api/offers-quote.ts',
  '/api/booking/availability': '@kropy/engine/routes/api/booking-availability.ts',
};

/**
 * Triple gate controlling whether SSR (`prerender = false`) endpoints may be injected:
 * 1. `manifest.runtime.mode === 'hybrid-worker'`
 * 2. Astro config has a server adapter configured (`hasAdapter === true`)
 * 3. Not running a static demo catalog build (`isStaticDemo === false`)
 */
export function shouldInjectSsrEndpoints(input: SsrEndpointGateInput): boolean {
  return (
    input.manifest.runtime.mode === 'hybrid-worker' &&
    input.hasAdapter === true &&
    input.isStaticDemo === false
  );
}

/**
 * Resolves normalized `site` (`SITE_URL`) and `base` (`SITE_BASE`) from environment variables.
 */
export function resolveAstroSiteAndBase(
  env: Record<string, string | undefined> = process.env,
): { site?: string; base: string } {
  const rawSiteUrl = env.SITE_URL?.trim();
  const site = rawSiteUrl && /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : undefined;
  const rawBase = env.SITE_BASE?.trim();
  const base = rawBase && rawBase.startsWith('/') ? rawBase : '/';
  return { ...(site ? { site } : {}), base };
}

/**
 * Generates the JS source for `virtual:kropy/site-config`.
 * Strictly serializes only static module imports and manifest metadata — never env vars or secrets.
 */
export function buildVirtualSiteConfigModule(params: {
  manifest: SiteManifest;
  layoutPath: string;
  siteLoaderPath: string;
  overrides: KropyOverridesMap;
}): string {
  const imports: string[] = [
    `import SiteLayout from ${JSON.stringify(params.layoutPath)};`,
    `import * as siteLoader from ${JSON.stringify(params.siteLoaderPath)};`,
  ];

  const overrideEntries: string[] = [];
  for (const [key, filePath] of Object.entries(params.overrides)) {
    if (!filePath) continue;
    imports.push(`import Override_${key} from ${JSON.stringify(filePath)};`);
    overrideEntries.push(`  ${key}: Override_${key},`);
  }

  return [
    ...imports,
    `export const manifest = ${JSON.stringify(params.manifest)};`,
    `export const overrides = {\n${overrideEntries.join('\n')}\n};`,
    `export { SiteLayout, siteLoader };`,
  ].join('\n');
}

/**
 * Capability-driven Astro 7 integration for `kropy-tenants` sites (`templates/*` and `apps/*`).
 */
export function kropyIntegration(options: KropyIntegrationOptions): AstroIntegration {
  const validationErrors = validateSiteManifest(options.manifest);
  if (validationErrors.length > 0) {
    throw new Error(
      `[@kropy/engine] Invalid SiteManifest "${options.manifest.id}":\n- ${validationErrors.join('\n- ')}`,
    );
  }

  const staticDemoEnvVar = options.staticDemoEnvVar ?? 'KROPY_STATIC_DEMO';

  return {
    name: '@kropy/engine',
    hooks: {
      'astro:config:setup': ({ config, updateConfig, injectRoute, logger }) => {
        const rootDir = fileURLToPath(config.root);
        const layoutPath = path.resolve(rootDir, options.layout).replace(/\\/g, '/');
        const siteLoaderPath = path.resolve(rootDir, options.siteLoader).replace(/\\/g, '/');
        const overrides = discoverOverrides(rootDir, options.overridesDir);

        const { site, base } = resolveAstroSiteAndBase(process.env);
        const hasExistingSitemap = config.integrations.some(
          (integration) => integration.name === '@astrojs/sitemap',
        );
        const shouldAttachSitemap =
          options.enableSitemap !== false && Boolean(site || config.site) && !hasExistingSitemap;

        const virtualModuleCode = buildVirtualSiteConfigModule({
          manifest: options.manifest,
          layoutPath,
          siteLoaderPath,
          overrides,
        });

        updateConfig({
          base: config.base && config.base !== '/' ? config.base : base,
          ...(site && !config.site ? { site } : {}),
          build: {
            format: 'directory',
          },
          ...(shouldAttachSitemap ? { integrations: [sitemap()] } : {}),
          vite: {
            plugins: [
              {
                name: 'kropy-engine-virtual-site-config',
                resolveId(id) {
                  if (id === VIRTUAL_SITE_CONFIG_ID) {
                    return RESOLVED_VIRTUAL_SITE_CONFIG_ID;
                  }
                  return undefined;
                },
                load(id) {
                  if (id === RESOLVED_VIRTUAL_SITE_CONFIG_ID) {
                    return virtualModuleCode;
                  }
                  return undefined;
                },
              },
            ],
          },
        });

        const injectMap = options.manifest.modules.inject_routes;
        if (injectMap.blog) {
          injectRoute({
            pattern: '/blog/[...slug]',
            entrypoint: '@kropy/engine/routes/blog.astro',
            prerender: true,
          });
        }
        if (injectMap.gallery) {
          injectRoute({
            pattern: '/galeria/[...slug]',
            entrypoint: '@kropy/engine/routes/gallery.astro',
            prerender: true,
          });
        }
        if (injectMap.booking) {
          injectRoute({
            pattern: '/agendar/[...slug]',
            entrypoint: '@kropy/engine/routes/booking.astro',
            prerender: true,
          });
        }
        if (injectMap.notFound !== false) {
          injectRoute({
            pattern: '/404',
            entrypoint: '@kropy/engine/routes/404.astro',
            prerender: true,
          });
        }

        const isStaticDemo = process.env[staticDemoEnvVar] === '1';
        const hasAdapter = Boolean(config.adapter);
        const allowSsr = shouldInjectSsrEndpoints({
          manifest: options.manifest,
          hasAdapter,
          isStaticDemo,
        });

        if (allowSsr) {
          for (const endpoint of options.manifest.runtime.ssr_endpoints) {
            const entrypoint = SSR_ENDPOINT_ENTRYPOINTS[endpoint];
            if (!entrypoint) {
              logger.warn(
                `Unknown SSR endpoint "${endpoint}" declared in manifest "${options.manifest.id}"; skipping injection.`,
              );
              continue;
            }
            injectRoute({
              pattern: endpoint,
              entrypoint,
              prerender: false,
            });
          }
        } else if (options.manifest.runtime.ssr_endpoints.length > 0) {
          logger.info(
            `Skipping SSR endpoint injection for "${options.manifest.id}" (mode=${options.manifest.runtime.mode}, hasAdapter=${hasAdapter}, staticDemo=${isStaticDemo}).`,
          );
        }
      },
    },
  };
}
