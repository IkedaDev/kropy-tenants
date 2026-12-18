import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const rawSiteUrl = process.env.SITE_URL?.trim();
const siteUrl = rawSiteUrl && /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : undefined;

export default defineConfig({
  output: 'static',
  ...(siteUrl ? { site: siteUrl, integrations: [sitemap()] } : {}),
  build: {
    format: 'directory',
  },
});
