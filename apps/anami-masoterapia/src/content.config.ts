import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const blogCollection = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(), // Usado para el excerpt y SEO
    pubDate: z.coerce.date(),
    author: z.string().default("Anette Lagos"),
    image: z.string(), // URL de la imagen principal
    category: z.enum(["Bienestar", "Salud", "Tips", "Novedades", "Belleza"]),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = {
  blog: blogCollection,
};
