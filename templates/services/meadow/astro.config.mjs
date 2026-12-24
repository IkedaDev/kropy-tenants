import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

const rawSiteUrl = process.env.SITE_URL?.trim();
const siteUrl = rawSiteUrl && /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : undefined;
const rawBase = process.env.SITE_BASE?.trim();
const base = rawBase && rawBase.startsWith('/') ? rawBase : '/';

export default defineConfig({
  output: 'static',
  adapter: cloudflare({
    imageService: 'passthrough',
    prerenderEnvironment: 'node',
  }),
  base,
  ...(siteUrl ? { site: siteUrl } : {}),
  integrations: [react(), ...(siteUrl ? [sitemap()] : [])],
  build: {
    format: 'directory',
  },
});
