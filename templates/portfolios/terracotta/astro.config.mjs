import { defineConfig } from 'astro/config';
import { kropyIntegration } from '@kropy/engine';
import { manifest } from './src/blueprint.ts';

export default defineConfig({
  output: 'static',
  integrations: [
    kropyIntegration({
      manifest,
      layout: './src/layouts/TerracottaLayout.astro',
      siteLoader: './src/lib/ikeda.ts',
    }),
  ],
});
