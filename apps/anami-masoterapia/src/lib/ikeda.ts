import { getCollection, type CollectionEntry } from "astro:content";
import {
  createIkedaClient,
  criteria,
  IkedaApiError,
  type Article,
  type CustomerAuthPublicConfig,
  type IkedaClient,
  type PublicActiveOffer,
  type ServiceCatalogItem,
  type SiteSection,
  type SiteSettings,
  type SiteStatusResult,
} from "@ikedadev/sdk";
import { getAstroSiteStatus } from "@ikedadev/sdk/astro";
import {
  buildSafeCssVarsRule,
  extractGlobalSeoSettings,
  resolveSiteSettings,
  sanitizeHexColor,
  type CalendarWhatsappMode,
  type PublicWebCalendarSummary,
  type ResolvedGlobalSeo,
} from "@kropy/astro-kit";
import { ANAMI_SEO_DEFAULTS, blueprint } from "../blueprint";
import {
  defaultLandingSections,
  toWhatsappPhone,
  type LandingSectionsData,
} from "../utils/data";
import type { FeatureHotel } from "../domain/models/FeatureHotel";

export interface ServiceCardItem {
  id: string;
  name: string;
  duration: string;
  durationMinutes: number;
  description: string;
  price: string;
  basePrice: number;
  currency: string;
  categoryId?: string | null;
  imageUrl?: string;
}

export interface MergedBlogPost {
  source: "ikeda" | "local";
  slug: string;
  title: string;
  description: string;
  pubDate: Date;
  updatedAt?: Date;
  readingTimeMinutes?: number;
  author: string;
  image: string;
  category?: string;
  tags: string[];
  featured?: boolean;
  contentHtml?: string;
  localEntry?: CollectionEntry<"blog">;
  seo: {
    metaTitle?: string;
    metaDescription?: string;
    ogImageUrl?: string;
    canonicalUrl?: string;
    noindex?: boolean;
  };
}

export interface ResolvedAnamiDesign {
  primaryColor: string | null;
  primaryDarkColor: string | null;
  backgroundColor: string | null;
  faviconHref: string;
  showFloatingWhatsapp: boolean;
  customCss: string | null;
}

export interface SiteSettingsBundle {
  design: ResolvedAnamiDesign;
  globalSeo: ResolvedGlobalSeo;
}

let clientInstance: IkedaClient | null = null;
let hasLoggedMissingCreds = false;
let mergedBlogCache: Promise<MergedBlogPost[]> | null = null;
let siteSettingsCache: Promise<SiteSettings | null> | null = null;
let customerPortalConfigCache: Promise<CustomerAuthPublicConfig | null> | null = null;

function getIkedaEnv(): { baseUrl?: string; apiKey?: string; tenantSlug?: string } {
  const baseUrl = (
    import.meta.env.IKEDA_API_URL ??
    (typeof process !== "undefined" ? process.env.IKEDA_API_URL : undefined)
  )?.trim();
  const apiKey = (
    import.meta.env.IKEDA_API_KEY ??
    (typeof process !== "undefined" ? process.env.IKEDA_API_KEY : undefined)
  )?.trim();
  const tenantSlug = (
    import.meta.env.IKEDA_TENANT_SLUG ??
    (typeof process !== "undefined" ? process.env.IKEDA_TENANT_SLUG : undefined)
  )?.trim();
  return { baseUrl, apiKey, tenantSlug };
}

function getIkedaClient(): IkedaClient | null {
  const { baseUrl, apiKey } = getIkedaEnv();
  if (!baseUrl || !apiKey) {
    if (!hasLoggedMissingCreds) {
      hasLoggedMissingCreds = true;
      console.warn(
        "[ikeda] IKEDA_API_URL o IKEDA_API_KEY no están configuradas; usando fallbacks locales para build/dev."
      );
    }
    return null;
  }

  if (!clientInstance) {
    clientInstance = createIkedaClient({
      routing: {
        mode: "monolith",
        baseUrl,
      },
      auth: {
        type: "apiKey",
        apiKey,
      },
      timeoutMs: 10_000,
    });
  }

  return clientInstance;
}

function pickField(
  source: Record<string, unknown>,
  ...keys: string[]
): unknown {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) {
      return source[key];
    }
  }
  return undefined;
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function asImageUrl(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === "object" && value !== null && "url" in value) {
    const url = (value as { url?: unknown }).url;
    if (typeof url === "string" && url.trim().length > 0) {
      return url.trim();
    }
  }
  return fallback;
}

function asImageAlt(
  explicitAlt: unknown,
  imageField: unknown,
  fallback: string
): string {
  if (typeof explicitAlt === "string" && explicitAlt.trim().length > 0) {
    return explicitAlt.trim();
  }
  if (
    typeof imageField === "object" &&
    imageField !== null &&
    "alt" in imageField
  ) {
    const alt = (imageField as { alt?: unknown }).alt;
    if (typeof alt === "string" && alt.trim().length > 0) {
      return alt.trim();
    }
  }
  return fallback;
}

function asRichText(
  value: unknown,
  fallbackText: string
): { text: string; html?: string } {
  if (typeof value === "object" && value !== null && "html" in value) {
    const rawHtml = (value as { html?: unknown }).html;
    if (typeof rawHtml === "string") {
      const trimmed = rawHtml.trim();
      const plain = trimmed
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .trim();
      if (plain.length > 0) {
        return { text: fallbackText, html: trimmed };
      }
    }
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return { text: value.trim() };
  }

  return { text: fallbackText };
}

const DEFAULT_HOTEL_ICON: FeatureHotel["icon"] = "renovacion";

function isValidHotelIcon(icon: unknown): icon is FeatureHotel["icon"] {
  return icon === "renovacion" || icon === "alivio" || icon === "vitalidad";
}

function normalizeHotelIcon(icon: unknown): FeatureHotel["icon"] {
  if (typeof icon === "string") {
    const normalized = icon.trim().toLowerCase();
    if (isValidHotelIcon(normalized)) return normalized;
  }
  return DEFAULT_HOTEL_ICON;
}

function parseHotelFeatures(
  value: unknown,
  fallback: FeatureHotel[]
): FeatureHotel[] {
  if (!Array.isArray(value) || value.length === 0) return fallback;
  const parsed: FeatureHotel[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const rawLabel = pickField(record, "label");
    if (typeof rawLabel !== "string" || rawLabel.trim().length === 0) continue;

    parsed.push({
      icon: normalizeHotelIcon(pickField(record, "icon")),
      label: rawLabel.trim(),
    });
  }

  return parsed.length > 0 ? parsed : fallback;
}

function isSuspendedOrModuleDisabledError(error: unknown): boolean {
  if (error instanceof IkedaApiError) {
    if (error.status === 401) return true;
    if (error.status === 403 && error.code === "MODULE_DISABLED") return true;
  }
  return false;
}

function handleBuildApiError(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  if (isSuspendedOrModuleDisabledError(error)) {
    const detail =
      error instanceof IkedaApiError
        ? `${error.status} ${error.code}`
        : "401/MODULE_DISABLED";
    console.warn(`[ikeda] Omitiendo error no bloqueante en ${context} (${detail}): ${message}`);
    return;
  }
  console.error(`[ikeda] Error en ${context}: ${message}`);
  if (import.meta.env.PROD) {
    throw new Error(
      `[ikeda] Fallo crítico en build de producción durante ${context}: ${message}`
    );
  }
}

/**
 * Verifica el estado del sitio (ACTIVE / SUSPENDED / ERROR) en build-time
 * usando `getAstroSiteStatus` (memoizado por proceso/tenant dentro del SDK).
 *
 * Solo `status === 'SUSPENDED'` marca `suspended: true`. Ante `'ERROR'`
 * (fallo transitorio) o sin credenciales locales, el sitio no se marca como suspendido.
 */
export async function getSiteStatus(): Promise<SiteStatusResult> {
  const client = getIkedaClient();
  if (!client) {
    return {
      suspended: false,
      status: "ACTIVE",
    };
  }

  const result = await getAstroSiteStatus(client);
  return {
    ...result,
    suspended: result.status === "SUSPENDED" && result.suspended === true,
  };
}

async function fetchCachedSiteSettings(
  siteStatus: SiteStatusResult
): Promise<SiteSettings | null> {
  if (siteStatus.suspended) return null;

  const client = getIkedaClient();
  if (!client) return null;

  const load = async (): Promise<SiteSettings | null> => {
    try {
      const result = await client.content.getSiteSettings();
      if (result.notModified || !result.data) return null;
      return result.data;
    } catch {
      return null;
    }
  };

  if (!import.meta.env.PROD) {
    return load();
  }

  if (!siteSettingsCache) {
    siteSettingsCache = load();
  }

  return siteSettingsCache;
}

/**
 * Resuelve la configuración de diseño (`colors`, `favicon`, `WhatsApp`) y SEO global
 * desde `site_settings` con fallback estricto al Blueprint local (`src/blueprint.ts`).
 *
 * - Cero llamadas HTTP sin credenciales o cuando el sitio está suspendido.
 * - Sanitización estricta de colores hex y CSS Custom Properties anti-CSS injection.
 */
export async function getSiteSettingsBundle(): Promise<SiteSettingsBundle> {
  const siteStatus = await getSiteStatus();
  const defaultFavicon = "/favicon.svg";

  if (!blueprint.settings || siteStatus.suspended) {
    return {
      design: {
        primaryColor: null,
        primaryDarkColor: null,
        backgroundColor: null,
        faviconHref: defaultFavicon,
        showFloatingWhatsapp: true,
        customCss: null,
      },
      globalSeo: extractGlobalSeoSettings(null, ANAMI_SEO_DEFAULTS, {
        allowHttpUrls: false,
        allowRelativeUrls: false,
      }),
    };
  }

  const remoteSettings = await fetchCachedSiteSettings(siteStatus);
  const resolved = resolveSiteSettings(blueprint.settings, remoteSettings, {
    allowHttpUrls: false,
    allowRelativeUrls: true,
  });

  const remotePrimary = sanitizeHexColor(remoteSettings?.values?.primary_color);
  const remotePrimaryDark = sanitizeHexColor(
    remoteSettings?.values?.primary_dark_color
  );
  const remoteBackground = sanitizeHexColor(
    remoteSettings?.values?.background_color
  );
  const faviconHref =
    typeof resolved.favicon_url === "string"
      ? resolved.favicon_url
      : defaultFavicon;
  const showFloatingWhatsapp =
    typeof resolved.show_floating_whatsapp === "boolean"
      ? resolved.show_floating_whatsapp
      : true;

  const cssVars: Record<string, string> = {};
  if (remotePrimary) {
    cssVars["--anami-brand-primary"] = remotePrimary;
    cssVars["--anami-brand-primary-hover"] = `color-mix(in srgb, ${remotePrimary} 86%, #000000)`;
  }
  if (remotePrimaryDark) {
    cssVars["--anami-brand-primary-dark"] = remotePrimaryDark;
    cssVars["--anami-brand-primary-dark-hover"] = `color-mix(in srgb, ${remotePrimaryDark} 86%, #000000)`;
  }
  if (remoteBackground) {
    cssVars["--anami-bg-body"] = remoteBackground;
  }

  const customCss =
    Object.keys(cssVars).length > 0 ? buildSafeCssVarsRule(cssVars) : null;

  const globalSeo = extractGlobalSeoSettings(resolved, ANAMI_SEO_DEFAULTS, {
    allowHttpUrls: false,
    allowRelativeUrls: false,
  });

  return {
    design: {
      primaryColor: remotePrimary,
      primaryDarkColor: remotePrimaryDark,
      backgroundColor: remoteBackground,
      faviconHref,
      showFloatingWhatsapp,
      customCss,
    },
    globalSeo,
  };
}

function formatClpPrice(amount: number, currency = "CLP"): string {
  return `$${amount.toLocaleString("es-CL")} ${currency || "CLP"}`;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getHotelCategoryId(): string | null {
  const raw = (
    import.meta.env.IKEDA_HOTEL_CATEGORY_ID ??
    (typeof process !== "undefined" ? process.env.IKEDA_HOTEL_CATEGORY_ID : undefined)
  )?.trim();
  if (!raw || !UUID_REGEX.test(raw)) return null;
  return raw;
}

/**
 * Obtiene los servicios activos desde `ikeda-monolith` (`catalog-api`) en build-time,
 * excluyendo categorías internas/no públicas parametrizadas vía `IKEDA_HOTEL_CATEGORY_ID`.
 */
export async function getActiveServices(): Promise<ServiceCardItem[]> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) return [];

  const client = getIkedaClient();
  if (!client) return [];

  const excludedHotelCategoryId = getHotelCategoryId();

  try {
    const result = await client.catalog.searchItems(
      criteria()
        .eq("is_active", true)
        .eq("item_type", "SERVICE")
        .orderBy("created_at", "asc")
        .paginate(1, 100)
    );

    const services = result.data.filter(
      (item): item is ServiceCatalogItem =>
        item.item_type === "SERVICE" &&
        item.is_active &&
        !(
          excludedHotelCategoryId &&
          item.category_id &&
          item.category_id.toLowerCase() === excludedHotelCategoryId.toLowerCase()
        )
    );

    return services.map((service) => ({
      id: service.id,
      name: service.name,
      duration: `${service.duration_minutes} min`,
      durationMinutes: service.duration_minutes,
      description: service.description ?? "",
      price: formatClpPrice(service.base_price, service.currency),
      basePrice: service.base_price,
      currency: service.currency || "CLP",
      categoryId: service.category_id ?? null,
      ...(service.image_url ? { imageUrl: service.image_url } : {}),
    }));
  } catch (error) {
    if (error instanceof IkedaApiError && (error.status === 401 || error.status === 403)) {
      console.warn(
        `[ikeda] Omitiendo servicios públicos (${error.status} ${error.code}): ${error.message}`
      );
      return [];
    }
    handleBuildApiError("getActiveServices", error);
    return [];
  }
}

/**
 * Obtiene las promociones públicas activas (`offers-api`) en build-time para
 * evaluación local en tarjetas de servicio y agenda (cero llamadas HTTP en cliente).
 * Degrada limpiamente a `[]` cuando el módulo `offers` está desactivado (`403 MODULE_DISABLED`)
 * o no hay credenciales locales.
 */
export async function getActiveOffers(): Promise<PublicActiveOffer[]> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) return [];

  const client = getIkedaClient();
  if (!client) return [];

  try {
    const result = await client.offers.getActiveOffers({
      onModuleDisabled: "return-empty",
    });
    if (result.notModified || result.moduleDisabled || !Array.isArray(result.data)) {
      return [];
    }
    return result.data;
  } catch (error) {
    if (
      error instanceof IkedaApiError &&
      (error.status === 401 || error.status === 403 || error.status === 404)
    ) {
      console.warn(
        `[ikeda] Omitiendo ofertas públicas (${error.status} ${error.code}): ${error.message}`
      );
      return [];
    }
    handleBuildApiError("getActiveOffers", error);
    return [];
  }
}

/**
 * Obtiene todas las secciones PUBLISHED en una sola llamada a `content-api`
 * y las mapea por `section_key` con fallback por campo hacia `src/utils/data.ts`.
 */
export async function getPublishedSections(): Promise<LandingSectionsData> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) return defaultLandingSections;

  const client = getIkedaClient();
  if (!client) return defaultLandingSections;

  try {
    const response = await client.content.listSections({ status: "PUBLISHED" });
    const sections: SiteSection[] = response.notModified ? [] : response.data;
    const byKey = new Map<string, Record<string, unknown>>();

    for (const section of sections) {
      if (section.status === "PUBLISHED" && section.content) {
        byKey.set(section.section_key, section.content);
      }
    }

    const hero = byKey.get("hero") ?? {};
    const bio = byKey.get("bio") ?? {};
    const servicesSection = byKey.get("services") ?? {};
    const hotel = byKey.get("hotel") ?? {};
    const cta = byKey.get("cta") ?? {};
    const contact = byKey.get("contact") ?? {};

    const heroImageField = pickField(hero, "image_url", "image-url", "imageUrl");
    const bioImageField = pickField(bio, "image_url", "image-url", "imageUrl");
    const hotelImageField = pickField(
      hotel,
      "image_url",
      "image-url",
      "imageUrl"
    );
    const ctaImageField = pickField(cta, "image_url", "image-url", "imageUrl");

    const bioDescription = asRichText(
      pickField(bio, "description"),
      defaultLandingSections.bio.description
    );
    const hotelTitle = asNonEmptyString(
      pickField(hotel, "title"),
      defaultLandingSections.hotel.title
    );
    const hotelDescription = asRichText(
      pickField(hotel, "description"),
      defaultLandingSections.hotel.description
    );

    const contactPhone = asNonEmptyString(
      pickField(contact, "phone"),
      defaultLandingSections.contact.phone
    );
    const unifiedWhatsappPhone = toWhatsappPhone(contactPhone);
    const ctaRawPhone = pickField(cta, "phone");
    const ctaPhone =
      typeof ctaRawPhone === "string" && ctaRawPhone.trim().length > 0
        ? toWhatsappPhone(ctaRawPhone, unifiedWhatsappPhone)
        : unifiedWhatsappPhone;

    return {
      hero: {
        accent: asNonEmptyString(
          pickField(hero, "accent"),
          defaultLandingSections.hero.accent
        ),
        title: asNonEmptyString(
          pickField(hero, "title"),
          defaultLandingSections.hero.title
        ),
        subtitle: asNonEmptyString(
          pickField(hero, "subtitle"),
          defaultLandingSections.hero.subtitle
        ),
        imageUrl: asImageUrl(
          heroImageField,
          defaultLandingSections.hero.imageUrl
        ),
        imageAlt: asImageAlt(
          pickField(hero, "image_alt", "image-alt", "imageAlt"),
          heroImageField,
          defaultLandingSections.hero.imageAlt
        ),
        badgeText: asNonEmptyString(
          pickField(hero, "badge_text", "badge-text", "badgeText"),
          defaultLandingSections.hero.badgeText
        ),
        linkText: asNonEmptyString(
          pickField(hero, "link_text", "link-text", "linkText"),
          defaultLandingSections.hero.linkText
        ),
        linkHref: asNonEmptyString(
          pickField(hero, "link_href", "link-href", "linkHref"),
          defaultLandingSections.hero.linkHref
        ),
      },
      bio: {
        name: asNonEmptyString(
          pickField(bio, "name"),
          defaultLandingSections.bio.name
        ),
        subtitle: asNonEmptyString(
          pickField(bio, "subtitle"),
          defaultLandingSections.bio.subtitle
        ),
        description: bioDescription.text,
        ...(bioDescription.html ? { descriptionHtml: bioDescription.html } : {}),
        signature: asNonEmptyString(
          pickField(bio, "signature"),
          defaultLandingSections.bio.signature
        ),
        imageUrl: asImageUrl(bioImageField, defaultLandingSections.bio.imageUrl),
        imageAlt: asImageAlt(
          pickField(bio, "image_alt", "image-alt", "imageAlt"),
          bioImageField,
          defaultLandingSections.bio.imageAlt
        ),
      },
      services: {
        subtitle: asNonEmptyString(
          pickField(servicesSection, "subtitle"),
          defaultLandingSections.services.subtitle
        ),
        title: asNonEmptyString(
          pickField(servicesSection, "title"),
          defaultLandingSections.services.title
        ),
      },
      hotel: {
        title: hotelTitle,
        description: hotelDescription.text,
        ...(hotelDescription.html
          ? { descriptionHtml: hotelDescription.html }
          : {}),
        imageUrl: asImageUrl(
          hotelImageField,
          defaultLandingSections.hotel.imageUrl
        ),
        imageAlt: asImageAlt(
          pickField(hotel, "image_alt", "image-alt", "imageAlt"),
          hotelImageField,
          hotelTitle
        ),
        features: parseHotelFeatures(
          pickField(hotel, "features"),
          defaultLandingSections.hotel.features
        ),
      },
      cta: {
        tag: asNonEmptyString(
          pickField(cta, "tag"),
          defaultLandingSections.cta.tag
        ),
        title: asNonEmptyString(
          pickField(cta, "title"),
          defaultLandingSections.cta.title
        ),
        text: asNonEmptyString(
          pickField(cta, "text"),
          defaultLandingSections.cta.text
        ),
        buttonText: asNonEmptyString(
          pickField(cta, "button_text", "button-text", "buttonText"),
          defaultLandingSections.cta.buttonText
        ),
        imageUrl: asImageUrl(
          ctaImageField,
          defaultLandingSections.cta.imageUrl
        ),
        imageAlt: asImageAlt(
          pickField(cta, "image_alt", "image-alt", "imageAlt"),
          ctaImageField,
          defaultLandingSections.cta.imageAlt
        ),
        phone: ctaPhone,
      },
      contact: {
        tag: asNonEmptyString(
          pickField(contact, "tag"),
          defaultLandingSections.contact.tag
        ),
        title: asNonEmptyString(
          pickField(contact, "title"),
          defaultLandingSections.contact.title
        ),
        subtitle: asNonEmptyString(
          pickField(contact, "subtitle"),
          defaultLandingSections.contact.subtitle
        ),
        phone: contactPhone,
        email: asNonEmptyString(
          pickField(contact, "email"),
          defaultLandingSections.contact.email
        ),
        instagram: asNonEmptyString(
          pickField(contact, "instagram"),
          defaultLandingSections.contact.instagram
        ),
        address: asNonEmptyString(
          pickField(contact, "address"),
          defaultLandingSections.contact.address
        ),
      },
    };
  } catch (error) {
    handleBuildApiError("getPublishedSections", error);
    return defaultLandingSections;
  }
}

async function fetchRemoteArticles(client: IkedaClient): Promise<Article[]> {
  const articles: Article[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage && page <= 20) {
    const result = await client.content.listArticles({
      status: "PUBLISHED",
      page,
      limit: 100,
    });
    articles.push(...result.data);
    hasNextPage = result.pagination.has_next_page;
    page += 1;
  }

  return articles;
}

function mapRemoteArticle(article: Article): MergedBlogPost {
  const dateSource = article.published_at ?? article.created_at;
  const fallbackImage = "/images/p2-s2-1.jpeg";
  const excerpt = article.excerpt?.trim() || undefined;
  const metaDescription = article.seo?.meta_description?.trim() || undefined;
  const updatedAt = article.updated_at ? new Date(article.updated_at) : undefined;
  const readingTimeMinutes =
    typeof article.reading_time_minutes === "number" &&
      article.reading_time_minutes > 0
      ? Math.round(article.reading_time_minutes)
      : undefined;

  const tags = Array.isArray(article.tags)
    ? article.tags
      .map((tag) => tag?.name?.trim())
      .filter((name): name is string => Boolean(name))
    : [];
  const featured =
    typeof article.metadata?.featured === "boolean"
      ? article.metadata.featured
      : false;

  return {
    source: "ikeda",
    slug: article.slug,
    title: article.title,
    description: excerpt ?? metaDescription ?? article.title,
    pubDate: new Date(dateSource),
    ...(updatedAt && !Number.isNaN(updatedAt.valueOf()) ? { updatedAt } : {}),
    ...(readingTimeMinutes ? { readingTimeMinutes } : {}),
    author: article.author_name_snapshot?.trim() || "Anette Lagos",
    image: article.cover_image_url ?? article.seo?.og_image_url ?? fallbackImage,
    category: article.category?.name,
    tags,
    featured,
    contentHtml: article.content_html,
    seo: {
      metaTitle: article.seo?.meta_title?.trim() || undefined,
      metaDescription,
      ogImageUrl:
        article.seo?.og_image_url ?? article.cover_image_url ?? undefined,
      canonicalUrl: article.seo?.canonical_url?.trim() || undefined,
      noindex: article.seo?.noindex,
    },
  };
}

function mapLocalArticle(entry: CollectionEntry<"blog">): MergedBlogPost {
  return {
    source: "local",
    slug: entry.id,
    title: entry.data.title,
    description: entry.data.description,
    pubDate: entry.data.pubDate,
    author: entry.data.author,
    image: entry.data.image,
    category: entry.data.category,
    tags: entry.data.tags ?? [],
    featured: entry.data.featured,
    localEntry: entry,
    seo: {
      metaTitle: entry.data.title,
      metaDescription: entry.data.description,
      ogImageUrl: entry.data.image,
    },
  };
}

/**
 * Fusiona los artículos PUBLISHED de `content-api` con los Markdown locales de `src/content/blog/`.
 * Si un `slug` existe en ambos, prevalece `content-api`.
 */
export async function getMergedBlogPosts(): Promise<MergedBlogPost[]> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) return [];

  if (mergedBlogCache) return mergedBlogCache;

  mergedBlogCache = (async () => {
    const localEntries = await getCollection("blog", ({ data }) => !data.draft);
    const bySlug = new Map<string, MergedBlogPost>();

    for (const entry of localEntries) {
      bySlug.set(entry.id, mapLocalArticle(entry));
    }

    const client = getIkedaClient();
    if (client) {
      try {
        const remoteArticles = await fetchRemoteArticles(client);
        for (const article of remoteArticles) {
          bySlug.set(article.slug, mapRemoteArticle(article));
        }
      } catch (error) {
        handleBuildApiError("getMergedBlogPosts", error);
      }
    }

    return Array.from(bySlug.values()).sort(
      (a, b) => b.pubDate.valueOf() - a.pubDate.valueOf()
    );
  })();

  return mergedBlogCache;
}

/**
 * Obtiene un artículo individual fusionado por `slug` (prioridad a `content-api`).
 */
export async function getBlogPostBySlug(
  slug: string
): Promise<MergedBlogPost | undefined> {
  const posts = await getMergedBlogPosts();
  return posts.find((post) => post.slug === slug);
}

/**
 * Consulta la configuración pública del Portal de Clientes (`customer_auth`) en build-time
 * para decidir si el header de páginas SSG muestra el acceso "Mi cuenta".
 * Degrada limpiamente a `null` cuando `customer_auth` está desactivado (`403 MODULE_DISABLED`),
 * el sitio está suspendido o faltan credenciales en dev local.
 */
export async function getCustomerPortalPublicConfig(): Promise<CustomerAuthPublicConfig | null> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) return null;

  const client = getIkedaClient();
  const { tenantSlug } = getIkedaEnv();
  if (!client || !tenantSlug) return null;

  const load = async (): Promise<CustomerAuthPublicConfig | null> => {
    try {
      return await client.customerAuth.getPublicConfig(tenantSlug);
    } catch (error) {
      if (
        error instanceof IkedaApiError &&
        (error.status === 401 || error.status === 403 || error.status === 404)
      ) {
        console.warn(
          `[ikeda] Portal de clientes desactivado u omitido (${error.status} ${error.code})`
        );
        return null;
      }
      console.warn("[ikeda] No se pudo consultar customerAuth.getPublicConfig en build-time:", {
        message: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  };

  if (!import.meta.env.PROD) {
    return load();
  }

  if (!customerPortalConfigCache) {
    customerPortalConfigCache = load();
  }

  return customerPortalConfigCache;
}

export interface PublicWebCalendarsBundle {
  whatsappMode: CalendarWhatsappMode;
  items: PublicWebCalendarSummary[];
}

/**
 * Obtiene los calendarios públicos web (`events-api`) en build-time para
 * configurar zona horaria, modo de WhatsApp y selector multi-profesional.
 * Degrada limpiamente a lista vacía ante `401`, `403 MODULE_DISABLED`, `404`
 * o ausencia de credenciales locales; el endpoint SSR `/api/booking/availability`
 * sigue resolviendo la disponibilidad en vivo en runtime.
 */
export async function getPublicWebCalendars(): Promise<PublicWebCalendarsBundle> {
  const siteStatus = await getSiteStatus();
  if (siteStatus.suspended) {
    return { whatsappMode: "GENERAL", items: [] };
  }

  const client = getIkedaClient();
  if (!client) {
    return { whatsappMode: "GENERAL", items: [] };
  }

  try {
    const res = await client.events.listPublicCalendars();
    if (res.notModified || !res.data || !Array.isArray(res.data.calendars)) {
      return { whatsappMode: "GENERAL", items: [] };
    }

    const whatsappMode: CalendarWhatsappMode =
      res.data.whatsapp_mode === "PER_CALENDAR" ? "PER_CALENDAR" : "GENERAL";

    const items: PublicWebCalendarSummary[] = res.data.calendars.map((cal) => {
      const publicLabel =
        typeof cal.public_label === "string" && cal.public_label.trim().length > 0
          ? cal.public_label.trim()
          : null;
      const contactPhone =
        typeof cal.contact_phone === "string" && cal.contact_phone.trim().length > 0
          ? cal.contact_phone.trim()
          : null;
      const slotInterval =
        typeof cal.slot_interval_minutes === "number" &&
        Number.isFinite(cal.slot_interval_minutes) &&
        cal.slot_interval_minutes >= 10
          ? Math.round(cal.slot_interval_minutes)
          : 30;

      return {
        id: cal.id,
        name: cal.name,
        public_label: publicLabel,
        label: publicLabel ?? cal.name,
        timezone: cal.timezone || "America/Santiago",
        slot_interval_minutes: slotInterval,
        contact_phone: contactPhone,
        display_order: typeof cal.display_order === "number" ? cal.display_order : 0,
      };
    });

    return { whatsappMode, items };
  } catch (error) {
    if (
      error instanceof IkedaApiError &&
      (error.status === 401 || error.status === 403 || error.status === 404)
    ) {
      console.warn(
        `[ikeda] Omitiendo calendarios públicos (${error.status} ${error.code}): ${error.message}`
      );
      return { whatsappMode: "GENERAL", items: [] };
    }
    console.warn("[ikeda] No se pudo consultar events.listPublicCalendars en build-time:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return { whatsappMode: "GENERAL", items: [] };
  }
}
