import { IkedaApiError, criteria, type PublicActiveOffer } from '@ikedadev/sdk';
import type {
  Article,
  BlogArticleDetail,
  BlogArticleSummary,
  CalendarWhatsappMode,
  CatalogItemView,
  GalleryDetail,
  GalleryImageItem,
  GallerySummary,
  LoaderOptions,
  PublicCalendarSummary,
  PublicWebCalendarSummary,
  SdkCatalogItem,
  SdkSiteSection,
  SiteSection,
  SiteSectionsMap,
  TenantClient,
} from './types.js';
import { normalizeHtmlContent, sanitizeSafeUrl } from './utils/url.js';

export type ModuleAvailability = 'ENABLED' | 'EMPTY' | 'DISABLED' | 'SUSPENDED';

export interface ModuleCollectionResult<T> {
  readonly status: ModuleAvailability;
  readonly items: T[];
}

export interface PublicWebCalendarsModuleResult {
  readonly status: ModuleAvailability;
  readonly whatsappMode: CalendarWhatsappMode;
  readonly items: PublicWebCalendarSummary[];
  readonly etag?: string | null;
}

export interface PublicWebCalendarsLoaderOptions extends LoaderOptions {
  /** Optional ETag for conditional requests (`If-None-Match`). */
  ifNoneMatch?: string;
}

/**
 * Returns true when an API error indicates that an optional module is disabled
 * for an otherwise ACTIVE tenant (`403` with `MODULE_DISABLED`, or `404`/`405`
 * on an unmounted optional endpoint). Strictly distinct from `401` (suspended).
 */
export function isModuleDisabledError(err: unknown): boolean {
  if (err instanceof IkedaApiError) {
    if (err.status === 403 || err.status === 404 || err.status === 405) {
      return true;
    }
    if (err.code === 'MODULE_DISABLED') {
      return true;
    }
  }
  if (typeof err === 'object' && err !== null) {
    const candidate = err as { status?: unknown; code?: unknown };
    if (
      candidate.code === 'MODULE_DISABLED' ||
      candidate.status === 403 ||
      candidate.status === 404 ||
      candidate.status === 405
    ) {
      return true;
    }
  }
  return false;
}

function isUnauthorizedError(err: unknown): boolean {
  if (err instanceof IkedaApiError) return err.status === 401;
  if (typeof err === 'object' && err !== null) {
    return (err as { status?: unknown }).status === 401;
  }
  return false;
}

function isGracefulEmptyError(err: unknown): boolean {
  return isUnauthorizedError(err) || isModuleDisabledError(err);
}

function shouldShortCircuit(client: TenantClient | null, options?: LoaderOptions): client is null {
  return !client || options?.siteStatus?.suspended === true;
}

function mapSection(section: SdkSiteSection): SiteSection {
  return {
    id: section.id,
    section_key: section.section_key,
    title: section.title,
    description: section.description ?? null,
    display_order: section.display_order,
    content: section.content ?? {},
    published_at: section.published_at ?? null,
  };
}

function mapCatalogItem(item: SdkCatalogItem, allowHttp: boolean): CatalogItemView {
  const image_url = sanitizeSafeUrl(item.image_url, { allowHttp });
  const gallery_urls = (item.gallery_urls ?? [])
    .map((u) => sanitizeSafeUrl(u, { allowHttp }))
    .filter((u): u is string => u !== null);

  return {
    id: item.id,
    name: item.name,
    description: item.description ?? null,
    item_type: item.item_type,
    category_id: item.category_id ?? null,
    base_price: item.base_price,
    currency: item.currency || 'CLP',
    ...(item.item_type === 'SERVICE' ? { duration_minutes: item.duration_minutes } : {}),
    image_url,
    gallery_urls,
    is_active: item.is_active,
    metadata: item.metadata ?? {},
  };
}

function mapArticleSummary(article: Article, allowHttp: boolean): BlogArticleSummary {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt ?? null,
    cover_image_url: sanitizeSafeUrl(article.cover_image_url, { allowHttp }),
    published_at: article.published_at ?? null,
    author_name: article.author_name_snapshot ?? null,
    reading_time_minutes: article.reading_time_minutes ?? 1,
    category_name: article.category?.name ?? null,
    tags: (article.tags ?? []).map((t) => t.name),
  };
}

function mapArticleDetail(article: Article, allowHttp: boolean): BlogArticleDetail {
  const summary = mapArticleSummary(article, allowHttp);
  return {
    ...summary,
    content_html: normalizeHtmlContent(article.content_html),
    seo: {
      meta_title: article.seo?.meta_title,
      meta_description: article.seo?.meta_description,
      canonical_url: sanitizeSafeUrl(article.seo?.canonical_url, {
        allowHttp,
        allowRelative: false,
      }),
      og_image_url: sanitizeSafeUrl(article.seo?.og_image_url, { allowHttp }),
      noindex: Boolean(article.seo?.noindex),
    },
  };
}

interface RawGalleryItemMetadata {
  credit?: unknown;
  location?: unknown;
  [key: string]: unknown;
}

interface RawGalleryItemPayload {
  id?: string;
  url?: string;
  image_url?: string;
  alt?: string | null;
  alt_text?: string | null;
  title?: string | null;
  caption?: string | null;
  credit?: string | null;
  location?: string | null;
  metadata?: RawGalleryItemMetadata | null;
  display_order?: number;
  width?: number;
  height?: number;
}

interface RawGallerySeoPayload {
  meta_title?: string;
  meta_description?: string;
  canonical_url?: string | null;
  og_image_url?: string | null;
  noindex?: boolean;
}

interface RawGalleryPayload {
  id?: string;
  slug?: string;
  title?: string;
  description?: string | null;
  cover_image_url?: string | null;
  published_at?: string | null;
  category?: string | null;
  tags?: unknown;
  location?: string | null;
  credit?: string | null;
  event_date?: string | null;
  is_featured?: boolean;
  display_order?: number;
  items_count?: number;
  seo?: RawGallerySeoPayload | null;
  items?: RawGalleryItemPayload[];
  images?: RawGalleryItemPayload[];
}

function readOptionalTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapGallery(raw: RawGalleryPayload, allowHttp: boolean): GallerySummary | null {
  if (!raw || typeof raw.slug !== 'string' || !raw.slug.trim()) return null;

  const sourceItems = Array.isArray(raw.items) && raw.items.length > 0
    ? [...raw.items].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    : Array.isArray(raw.images)
      ? raw.images
      : [];

  const images: GalleryImageItem[] = [];
  for (const img of sourceItems) {
    const safeUrl = sanitizeSafeUrl(img.image_url ?? img.url, { allowHttp });
    if (!safeUrl) continue;
    const altCandidate = img.alt_text ?? img.alt ?? img.title ?? raw.title ?? 'Imagen de galería';
    const title = readOptionalTrimmedString(img.title);
    const caption = readOptionalTrimmedString(img.caption) ?? (title ? null : null);
    const credit =
      readOptionalTrimmedString(img.credit) ?? readOptionalTrimmedString(img.metadata?.credit);
    const location =
      readOptionalTrimmedString(img.location) ?? readOptionalTrimmedString(img.metadata?.location);

    images.push({
      id: img.id,
      url: safeUrl,
      alt: altCandidate.trim(),
      ...(title !== null ? { title } : {}),
      caption: caption ?? img.caption ?? img.title ?? null,
      ...(credit !== null ? { credit } : {}),
      ...(location !== null ? { location } : {}),
      width: img.width,
      height: img.height,
    });
  }

  const cover_image_url =
    sanitizeSafeUrl(raw.cover_image_url, { allowHttp }) ?? images[0]?.url ?? null;

  const category = readOptionalTrimmedString(raw.category);
  const location = readOptionalTrimmedString(raw.location);
  const credit = readOptionalTrimmedString(raw.credit);
  const event_date = readOptionalTrimmedString(raw.event_date);
  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .map((tag) => readOptionalTrimmedString(tag))
        .filter((tag): tag is string => tag !== null)
    : undefined;

  const seo = raw.seo
    ? {
        meta_title: raw.seo.meta_title,
        meta_description: raw.seo.meta_description,
        canonical_url: sanitizeSafeUrl(raw.seo.canonical_url, {
          allowHttp,
          allowRelative: false,
        }),
        og_image_url: sanitizeSafeUrl(raw.seo.og_image_url, { allowHttp }),
        noindex: Boolean(raw.seo.noindex),
      }
    : undefined;

  return {
    id: raw.id ?? raw.slug,
    slug: raw.slug.trim(),
    title: (raw.title ?? raw.slug).trim(),
    description: raw.description ?? null,
    cover_image_url,
    images,
    published_at: raw.published_at ?? null,
    ...(category !== null ? { category } : {}),
    ...(tags && tags.length > 0 ? { tags } : {}),
    ...(location !== null ? { location } : {}),
    ...(credit !== null ? { credit } : {}),
    ...(event_date !== null ? { event_date } : {}),
    ...(typeof raw.is_featured === 'boolean' ? { is_featured: raw.is_featured } : {}),
    ...(typeof raw.display_order === 'number' ? { display_order: raw.display_order } : {}),
    ...(typeof raw.items_count === 'number' ? { items_count: raw.items_count } : {}),
    ...(seo ? { seo } : {}),
  };
}

/**
 * Fetches published site sections indexed by `section_key` (e.g. `hero`, `about`, `contact`, `cta`, `faq`).
 * Tolerates 401, 403 MODULE_DISABLED, and suspended sites by returning `{}` without throwing.
 */
export async function fetchSiteSections(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<SiteSectionsMap> {
  if (shouldShortCircuit(client, options)) {
    return {};
  }

  try {
    const result = await client.sdk.content.listSections({ status: 'PUBLISHED' });
    if (result.notModified || !Array.isArray(result.data)) {
      return {};
    }

    const sorted = [...result.data].sort((a, b) => a.display_order - b.display_order);
    const map: SiteSectionsMap = {};
    for (const section of sorted) {
      map[section.section_key] = mapSection(section);
    }
    return map;
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return {};
    }
    return {};
  }
}

/**
 * Fetches active catalog items (services/products/bundles) with sanitized image URLs.
 * Tolerates 401, 403 MODULE_DISABLED, and suspended sites by returning `[]` without throwing.
 */
export async function fetchCatalogItems(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<CatalogItemView[]> {
  if (shouldShortCircuit(client, options)) {
    return [];
  }

  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit ?? 50;

  try {
    const query = criteria().eq('is_active', true).paginate(1, limit).build();
    const res = await client.sdk.catalog.searchItems(query);
    return (res.data ?? [])
      .filter((item) => item.is_active)
      .map((item) => mapCatalogItem(item, allowHttp));
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return [];
    }
    return [];
  }
}

/**
 * Fetches published blog articles.
 * Tolerates 401, 403 MODULE_DISABLED, and suspended sites by returning `[]` without throwing.
 */
export async function fetchBlogArticles(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<BlogArticleSummary[]> {
  if (shouldShortCircuit(client, options)) {
    return [];
  }

  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit ?? 50;

  try {
    const res = await client.sdk.content.listArticles({
      status: 'PUBLISHED',
      page: 1,
      limit,
      orderBy: [{ field: 'published_at', direction: 'desc' }],
    });
    return (res.data ?? []).map((article) => mapArticleSummary(article, allowHttp));
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return [];
    }
    return [];
  }
}

/**
 * Fetches a single published blog article by slug.
 * Tolerates 401, 403 MODULE_DISABLED, 404, and suspended sites by returning `null` without throwing.
 */
export async function fetchBlogArticleBySlug(
  client: TenantClient | null,
  slug: string,
  options: LoaderOptions = {},
): Promise<BlogArticleDetail | null> {
  if (shouldShortCircuit(client, options)) {
    return null;
  }

  const cleanSlug = slug?.trim();
  if (!cleanSlug) return null;

  const allowHttp = options.allowHttpUrls === true;

  try {
    const res = await client.sdk.content.getArticleBySlug(cleanSlug);
    if (res.notModified || !res.data) {
      return null;
    }
    return mapArticleDetail(res.data, allowHttp);
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return null;
    }
    return null;
  }
}

/**
 * Fetches published galleries (using `content` service `/v1/galleries`).
 * Tolerates 401, 403 MODULE_DISABLED, 404/405, and suspended sites by returning `[]` without throwing.
 */
export async function fetchGalleries(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<GallerySummary[]> {
  if (shouldShortCircuit(client, options)) {
    return [];
  }

  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit;

  try {
    const res = await client.sdk.content.getGalleries(
      { status: 'PUBLISHED', includeItems: true },
      { onModuleDisabled: 'empty' },
    );
    if (res.notModified || !Array.isArray(res.data)) {
      return [];
    }

    const mapped = res.data
      .map((item) => mapGallery(item, allowHttp))
      .filter((item): item is GallerySummary => item !== null);
    return typeof limit === 'number' ? mapped.slice(0, limit) : mapped;
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return [];
    }
    return [];
  }
}

/**
 * Fetches a single published gallery by slug.
 * Tolerates 401, 403 MODULE_DISABLED, 404/405, and suspended sites by returning `null` without throwing.
 */
export async function fetchGalleryBySlug(
  client: TenantClient | null,
  slug: string,
  options: LoaderOptions = {},
): Promise<GalleryDetail | null> {
  if (shouldShortCircuit(client, options)) {
    return null;
  }

  const cleanSlug = slug?.trim();
  if (!cleanSlug) return null;

  const allowHttp = options.allowHttpUrls === true;

  try {
    const res = await client.sdk.content.getGalleryBySlug(cleanSlug, {
      onModuleDisabled: 'empty',
    });
    if (res.notModified || !res.data) {
      return null;
    }

    return mapGallery(res.data, allowHttp);
  } catch (err) {
    if (isGracefulEmptyError(err)) {
      return null;
    }
    return null;
  }
}

/**
 * Generic additive wrapper that executes a module collection fetch and exposes
 * explicit lifecycle availability (`ENABLED`, `EMPTY`, `DISABLED`, `SUSPENDED`)
 * without throwing on `401` or `403 MODULE_DISABLED`.
 */
export async function fetchModuleCollection<T>(
  client: TenantClient | null,
  options: LoaderOptions,
  fetcher: (activeClient: TenantClient) => Promise<T[]>,
): Promise<ModuleCollectionResult<T>> {
  if (options?.siteStatus?.suspended === true) {
    return { status: 'SUSPENDED', items: [] };
  }
  if (!client) {
    return { status: 'EMPTY', items: [] };
  }

  try {
    const items = await fetcher(client);
    return {
      status: items.length > 0 ? 'ENABLED' : 'EMPTY',
      items,
    };
  } catch (err) {
    if (isUnauthorizedError(err)) {
      return { status: 'SUSPENDED', items: [] };
    }
    if (isModuleDisabledError(err)) {
      return { status: 'DISABLED', items: [] };
    }
    return { status: 'EMPTY', items: [] };
  }
}

export async function fetchCatalogModule(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<ModuleCollectionResult<CatalogItemView>> {
  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit ?? 50;

  return fetchModuleCollection(client, options, async (activeClient) => {
    const query = criteria().eq('is_active', true).paginate(1, limit).build();
    const res = await activeClient.sdk.catalog.searchItems(query);
    return (res.data ?? [])
      .filter((item) => item.is_active)
      .map((item) => mapCatalogItem(item, allowHttp));
  });
}

export async function fetchBlogModule(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<ModuleCollectionResult<BlogArticleSummary>> {
  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit ?? 50;

  return fetchModuleCollection(client, options, async (activeClient) => {
    const res = await activeClient.sdk.content.listArticles({
      status: 'PUBLISHED',
      page: 1,
      limit,
      orderBy: [{ field: 'published_at', direction: 'desc' }],
    });
    return (res.data ?? []).map((article) => mapArticleSummary(article, allowHttp));
  });
}

export async function fetchGalleriesModule(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<ModuleCollectionResult<GallerySummary>> {
  const allowHttp = options.allowHttpUrls === true;
  const limit = options.limit;

  return fetchModuleCollection(client, options, async (activeClient) => {
    const res = await activeClient.sdk.content.getGalleries(
      { status: 'PUBLISHED', includeItems: true },
      { onModuleDisabled: 'throw' },
    );
    if (res.notModified || !Array.isArray(res.data)) {
      return [];
    }

    const mapped = res.data
      .map((item) => mapGallery(item, allowHttp))
      .filter((item): item is GallerySummary => item !== null);
    return typeof limit === 'number' ? mapped.slice(0, limit) : mapped;
  });
}

/**
 * Fetches opt-in public calendars (`is_public === true`) from the `events` module.
 * Tolerates `401` (suspended) and `403 MODULE_DISABLED` without throwing.
 */
export async function fetchPublicCalendarsModule(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<ModuleCollectionResult<PublicCalendarSummary>> {
  return fetchModuleCollection(client, options, async (activeClient) => {
    const calendars = await activeClient.sdk.events.listCalendars();
    return (calendars ?? [])
      .filter((cal) => cal.is_public === true)
      .map((cal) => ({
        id: cal.id,
        name: cal.name,
        timezone: cal.timezone || 'America/Santiago',
        is_public: cal.is_public,
        working_hours:
          cal.working_hours && typeof cal.working_hours === 'object'
            ? (cal.working_hours as Record<string, unknown>)
            : null,
      }));
  });
}

/**
 * Fetches active public web-default calendars plus `whatsapp_mode` from `events-api`
 * (`GET /v1/public/calendars` via `client.sdk.events.listPublicCalendars()`).
 * Tolerates `401` (suspended), `403 MODULE_DISABLED`, and empty lists without throwing.
 * Stateless and compatible with `ETag`/`304` and per-request SSR isolation.
 */
export async function fetchPublicWebCalendarsModule(
  client: TenantClient | null,
  options: PublicWebCalendarsLoaderOptions = {},
): Promise<PublicWebCalendarsModuleResult> {
  if (options?.siteStatus?.suspended === true) {
    return { status: 'SUSPENDED', whatsappMode: 'GENERAL', items: [] };
  }
  if (!client) {
    return { status: 'EMPTY', whatsappMode: 'GENERAL', items: [] };
  }

  try {
    const res = await client.sdk.events.listPublicCalendars(
      options.ifNoneMatch ? { ifNoneMatch: options.ifNoneMatch } : undefined,
    );
    if (res.notModified || !res.data || !Array.isArray(res.data.calendars)) {
      return {
        status: 'EMPTY',
        whatsappMode: 'GENERAL',
        items: [],
        etag: res.etag ?? null,
      };
    }

    const whatsappMode: CalendarWhatsappMode =
      res.data.whatsapp_mode === 'PER_CALENDAR' ? 'PER_CALENDAR' : 'GENERAL';

    const items: PublicWebCalendarSummary[] = res.data.calendars.map((cal) => {
      const publicLabel =
        typeof cal.public_label === 'string' && cal.public_label.trim().length > 0
          ? cal.public_label.trim()
          : null;
      const contactPhone =
        typeof cal.contact_phone === 'string' && cal.contact_phone.trim().length > 0
          ? cal.contact_phone.trim()
          : null;
      const slotInterval =
        typeof cal.slot_interval_minutes === 'number' &&
        Number.isFinite(cal.slot_interval_minutes) &&
        cal.slot_interval_minutes >= 10
          ? Math.round(cal.slot_interval_minutes)
          : 30;

      return {
        id: cal.id,
        name: cal.name,
        public_label: publicLabel,
        label: publicLabel ?? cal.name,
        timezone: cal.timezone || 'America/Santiago',
        slot_interval_minutes: slotInterval,
        contact_phone: contactPhone,
        display_order: typeof cal.display_order === 'number' ? cal.display_order : 0,
      };
    });

    return {
      status: items.length > 0 ? 'ENABLED' : 'EMPTY',
      whatsappMode,
      items,
      etag: res.etag ?? null,
    };
  } catch (err) {
    if (isUnauthorizedError(err)) {
      return { status: 'SUSPENDED', whatsappMode: 'GENERAL', items: [] };
    }
    if (isModuleDisabledError(err)) {
      return { status: 'DISABLED', whatsappMode: 'GENERAL', items: [] };
    }
    return { status: 'EMPTY', whatsappMode: 'GENERAL', items: [] };
  }
}

/**
 * Fetches active public promotions from the `offers` module.
 * Tolerates `401` (suspended) and `403 MODULE_DISABLED` without throwing.
 */
export async function fetchActiveOffersModule(
  client: TenantClient | null,
  options: LoaderOptions = {},
): Promise<ModuleCollectionResult<PublicActiveOffer>> {
  return fetchModuleCollection(client, options, async (activeClient) => {
    const res = await activeClient.sdk.offers.getActiveOffers({
      onModuleDisabled: 'throw',
    });
    if (res.notModified || !Array.isArray(res.data)) {
      return [];
    }
    return res.data;
  });
}

// Semantic aliases matching the architecture spec
export const getPublishedSections = fetchSiteSections;
export const getActiveCatalogItems = fetchCatalogItems;
export const getPublishedArticles = fetchBlogArticles;
export const getPublishedGalleries = fetchGalleries;
