import { defineConfig } from 'astro/config';
import { kropyIntegration } from '@kropy/engine';
import { manifest } from './src/blueprint.ts';

export default defineConfig({
  output: 'static',
  integrations: [
    kropyIntegration({
      manifest,
      layout: './src/layouts/PortfolioLayout.astro',
      siteLoader: './src/lib/ikeda.ts',
    }),
  ],
});
