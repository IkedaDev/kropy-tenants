import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import { kropyIntegration } from '@kropy/engine';
import { manifest } from './src/blueprint.ts';

export default defineConfig({
  output: 'static',
  session: false,
  adapter: cloudflare({
    imageService: 'passthrough',
    prerenderEnvironment: 'node',
  }),
  integrations: [
    react(),
    kropyIntegration({
      manifest,
      layout: './src/layouts/ServicesLayout.astro',
      siteLoader: './src/lib/ikeda.ts',
    }),
  ],
});
