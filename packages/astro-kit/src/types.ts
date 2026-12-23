import type {
  Article,
  CalendarWhatsappMode,
  CatalogItem as SdkCatalogItem,
  IkedaClient,
  IkedaServiceName,
  SiteSection as SdkSiteSection,
} from '@ikedadev/sdk';

/**
 * Configuration passed explicitly by the host app (never read from env inside @kropy/astro-kit).
 */
export interface TenantClientConfig {
  /** Base URL for monolith mode (e.g. `https://api.ikedadev.com`). */
  baseUrl?: string;
  /** Service URL map when `mode === 'microservices'`. */
  serviceUrls?: Partial<Record<IkedaServiceName, string>>;
  /** Routing mode. Defaults to `'monolith'`. */
  mode?: 'monolith' | 'microservices';
  /** Server-only API key (`IKEDA_API_KEY`). */
  apiKey: string;
  /** Optional tenant UUID (`IKEDA_TENANT_ID`) carried alongside the client. */
  tenantId?: string;
  /** Optional request timeout in milliseconds. */
  timeoutMs?: number;
  /** Optional custom fetch implementation (useful for tests or Cloudflare Service Bindings). */
  fetch?: typeof globalThis.fetch;
}

/**
 * Thin immutable wrapper holding an isolated IkedaClient instance and optional tenant metadata.
 * No global state or module-level singleton is ever retained.
 */
export interface TenantClient {
  readonly sdk: IkedaClient;
  readonly tenantId?: string;
}

/**
 * Explicit runtime context injected from the app layer (SSG today, SSR middleware in Phase 3).
 */
export interface TenantRuntimeContext {
  readonly client: TenantClient | null;
  readonly tenantId?: string;
  readonly theme: SiteTheme;
  readonly siteUrl?: string;
  readonly isProd: boolean;
  readonly allowHttpUrls?: boolean;
}

export type SiteTheme = 'default' | 'editorial' | 'minimal' | (string & {});

/**
 * Public-safe suspension reason exposed to UI components.
 * Billing, admin, or abuse reasons are NEVER exposed to public visitors.
 */
export type PublicSuspensionReason = 'MAINTENANCE' | 'UNAVAILABLE' | null;

export interface SiteStatus {
  readonly status: 'ACTIVE' | 'SUSPENDED';
  readonly suspended: boolean;
  /** `'MAINTENANCE'` shows maintenance message; `'UNAVAILABLE'` shows neutral out-of-service message. */
  readonly reason: PublicSuspensionReason;
  /** Internal diagnostic reason code (never render in public HTML). */
  readonly rawReason?: string | null;
  /** True when running in local dev without credentials (demo mode). */
  readonly isDemoMode?: boolean;
}

export interface ResolveSiteStatusOptions {
  tenantId?: string;
  isProd?: boolean;
  cache?: boolean;
}

export interface LoaderOptions {
  /** When `siteStatus.suspended === true`, loaders short-circuit and return empty results immediately. */
  siteStatus?: SiteStatus;
  /** Allow `http://` URLs in sanitized media/links (strictly for local dev). */
  allowHttpUrls?: boolean;
  /** Optional pagination limit override. */
  limit?: number;
}

export interface SiteSection<TContent extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  section_key: string;
  title: string;
  description: string | null;
  display_order: number;
  content: TContent;
  published_at: string | null;
}

export type SiteSectionsMap = Record<string, SiteSection>;

export interface CatalogItemView {
  id: string;
  name: string;
  description: string | null;
  item_type: SdkCatalogItem['item_type'];
  category_id?: string | null;
  base_price: number;
  currency: string;
  duration_minutes?: number;
  image_url: string | null;
  gallery_urls: string[];
  is_active: boolean;
  metadata?: Record<string, unknown>;
}

export interface BlogArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image_url: string | null;
  published_at: string | null;
  author_name: string | null;
  reading_time_minutes: number;
  category_name?: string | null;
  tags: string[];
}

export interface BlogArticleDetail extends BlogArticleSummary {
  content_html: string;
  seo: {
    meta_title?: string;
    meta_description?: string;
    canonical_url?: string | null;
    og_image_url?: string | null;
    noindex: boolean;
  };
}

export interface GalleryImageItem {
  id?: string;
  url: string;
  alt: string;
  title?: string | null;
  caption?: string | null;
  credit?: string | null;
  location?: string | null;
  width?: number;
  height?: number;
}

export interface GallerySeoMeta {
  meta_title?: string;
  meta_description?: string;
  canonical_url?: string | null;
  og_image_url?: string | null;
  noindex?: boolean;
}

export interface GallerySummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  images: GalleryImageItem[];
  published_at?: string | null;
  category?: string | null;
  tags?: string[];
  location?: string | null;
  credit?: string | null;
  event_date?: string | null;
  is_featured?: boolean;
  display_order?: number;
  items_count?: number;
  seo?: GallerySeoMeta;
}

export type GalleryDetail = GallerySummary;

export interface PublicCalendarSummary {
  id: string;
  name: string;
  timezone: string;
  is_public: boolean;
  working_hours: Record<string, unknown> | null;
}

export interface PublicWebCalendarSummary {
  id: string;
  name: string;
  public_label: string | null;
  /** Display label for public visitors (`public_label || name`). */
  label: string;
  timezone: string;
  slot_interval_minutes: number;
  contact_phone: string | null;
  display_order: number;
}

export type { Article, CalendarWhatsappMode, SdkCatalogItem, SdkSiteSection };
