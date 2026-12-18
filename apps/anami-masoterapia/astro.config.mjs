import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

import react from "@astrojs/react";

// https://astro.build/config
export default defineConfig({
  // Dominio oficial por defecto; sobreescribible vía SITE_URL en entornos de prueba
  site: process.env.SITE_URL?.trim() || "https://temucomasajes.cl",

  // Genera automáticamente el sitemap.xml para Google
  integrations: [sitemap(), react()],

  build: {
    // Optimización de assets
    inlineStylesheets: "auto",
  },
});
