import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import react from "@astrojs/react";

// https://astro.build/config
export default defineConfig({
  // Dominio oficial por defecto; sobreescribible vía SITE_URL en entornos de prueba
  site: process.env.SITE_URL?.trim() || "https://temucomasajes.cl",

  // SSG por defecto para todas las páginas .astro; solo /api/offers/quote.ts usa `prerender = false`
  output: "static",
  session: false,
  adapter: cloudflare({
    imageService: "passthrough",
    prerenderEnvironment: "node",
  }),

  // Genera automáticamente el sitemap.xml para Google
  integrations: [sitemap(), react()],

  build: {
    // Optimización de assets
    inlineStylesheets: "auto",
  },
});
