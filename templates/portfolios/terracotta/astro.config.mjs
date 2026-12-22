import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const rawSiteUrl = process.env.SITE_URL?.trim();
const siteUrl = rawSiteUrl && /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : undefined;
const rawBase = process.env.SITE_BASE?.trim();
const base = rawBase && rawBase.startsWith('/') ? rawBase : '/';

export default defineConfig({
  output: 'static',
  base,
  ...(siteUrl ? { site: siteUrl, integrations: [sitemap()] } : {}),
  build: {
    format: 'directory',
  },
});
