import type { AstroCookies } from "astro";
import {
  criteria,
  IkedaApiError,
  type Booking,
  type CustomerAccountView,
  type CustomerAuthTokenResponse,
  type IkedaClient,
  type Invoice,
  type PaymentTransaction,
  type Subscription,
} from "@ikedadev/sdk";
import { computeInvoiceTaxBreakdown, resolveReusableCheckoutUrl } from "./customer-billing";

export const ACCESS_TOKEN_COOKIE = "anami_ca_access";
export const REFRESH_TOKEN_COOKIE = "anami_ca_refresh";
const REFRESH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface AuthenticatedCustomerSession {
  accessToken: string;
  customer: CustomerAccountView;
  refreshed: boolean;
}

export interface SafeCustomerProfile {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  hasPassword: boolean;
  hasCrmProfile: boolean;
  providers: string[];
  lastLoginAt: string | null;
}

export interface SafeCustomerBooking {
  id: string;
  bookingCode: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  status: Booking["status"];
  totalPrice: number;
  totalDurationMinutes: number;
  currency: string;
  items: {
    name: string;
    quantity: number;
    durationMinutes: number;
    lineTotal: number;
  }[];
}

export interface SafeCustomerInvoice {
  id: string;
  invoiceNumber: string;
  status: Invoice["status"];
  currency: string;
  minorUnitDecimals: number;
  netAmount: number;
  discountTotal: number;
  taxTotal: number;
  totalAmount: number;
  amountPaid: number;
  amountRefunded: number;
  amountDue: number;
  dueAt: string | null;
  paidAt: string | null;
  createdAt: string;
  canPayOnline: boolean;
  reusableCheckoutUrl: string | null;
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    lineSubtotal: number;
    lineTax: number;
    lineTotal: number;
    taxRateBps: number;
    taxIncluded: boolean;
  }[];
}

export interface SafeCustomerPayment {
  id: string;
  invoiceId: string;
  status: PaymentTransaction["status"];
  paymentSource: PaymentTransaction["payment_source"];
  paymentMethodType: string | null;
  amount: number;
  currency: string;
  reference: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface SafeCustomerSubscription {
  id: string;
  subscriptionCode: string;
  planName: string;
  billingInterval: string | null;
  status: Subscription["status"];
  amount: number;
  discountAmount: number;
  currency: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export function isLocalhostHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]"
  );
}

export function shouldUseSecureCookies(url: URL): boolean {
  return !isLocalhostHostname(url.hostname);
}

export function setSessionCookies(
  cookies: AstroCookies,
  tokens: Pick<CustomerAuthTokenResponse, "access_token" | "refresh_token" | "expires_in">,
  url: URL
): void {
  const secure = shouldUseSecureCookies(url);
  const accessMaxAge =
    typeof tokens.expires_in === "number" && tokens.expires_in > 0
      ? Math.floor(tokens.expires_in)
      : 900;

  cookies.set(ACCESS_TOKEN_COOKIE, tokens.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: accessMaxAge,
  });

  cookies.set(REFRESH_TOKEN_COOKIE, tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookies(cookies: AstroCookies, url: URL): void {
  const secure = shouldUseSecureCookies(url);
  cookies.delete(ACCESS_TOKEN_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
  });
  cookies.delete(REFRESH_TOKEN_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
  });
}

function isCustomerEmailVerified(customer: CustomerAccountView): boolean {
  if (customer.email_verified_at) return true;
  if (
    Array.isArray(customer.identities) &&
    customer.identities.some((identity) => identity.email_verified === true)
  ) {
    return true;
  }
  return false;
}

/**
 * Anti-Account Takeover: solo auto-vincula una ficha CRM previa cuando la cuenta
 * tiene el correo verificado (`email_verified_at !== null` o identidad OAuth verificada).
 */
async function tryAutoLinkVerifiedCrmClient(
  client: IkedaClient,
  customer: CustomerAccountView
): Promise<CustomerAccountView> {
  if (customer.crm_client_id) return customer;
  if (!isCustomerEmailVerified(customer)) return customer;

  const normalizedEmail = customer.email.trim().toLowerCase();
  if (!normalizedEmail) return customer;

  try {
    const search = await client.crm.searchClients(
      criteria().eq("email", normalizedEmail).paginate(1, 5)
    );
    const activeMatches = search.data.filter(
      (c) =>
        c.is_active !== false &&
        typeof c.email === "string" &&
        c.email.trim().toLowerCase() === normalizedEmail
    );

    if (activeMatches.length !== 1) {
      return customer;
    }

    const updated = await client.customerAuth.linkCrmClient(
      customer.id,
      activeMatches[0].id
    );
    return updated;
  } catch (error) {
    if (error instanceof IkedaApiError && error.status === 403) {
      return customer;
    }
    console.warn("[customer-session] Auto-vinculación CRM omitida:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return customer;
  }
}

/**
 * Resuelve la sesión autenticada desde cookies `HttpOnly`.
 * Si el `access_token` expiró (`401`) o no está presente, intenta refresh silencioso
 * y rota las cookies en `AstroCookies` sobre la respuesta real.
 */
export async function getAuthenticatedCustomer(
  client: IkedaClient,
  cookies: AstroCookies,
  url: URL
): Promise<AuthenticatedCustomerSession | null> {
  const accessToken = cookies.get(ACCESS_TOKEN_COOKIE)?.value?.trim();
  const refreshToken = cookies.get(REFRESH_TOKEN_COOKIE)?.value?.trim();

  if (!accessToken && !refreshToken) {
    return null;
  }

  if (accessToken) {
    try {
      const me = await client.customerAuth.getMe(accessToken);
      const linked = await tryAutoLinkVerifiedCrmClient(client, me);
      return {
        accessToken,
        customer: linked,
        refreshed: false,
      };
    } catch (error) {
      if (!(error instanceof IkedaApiError) || error.status !== 401) {
        return null;
      }
    }
  }

  if (!refreshToken) {
    clearSessionCookies(cookies, url);
    return null;
  }

  try {
    const refreshedTokens = await client.customerAuth.refresh(refreshToken);
    setSessionCookies(cookies, refreshedTokens, url);
    const linked = await tryAutoLinkVerifiedCrmClient(
      client,
      refreshedTokens.customer
    );
    return {
      accessToken: refreshedTokens.access_token,
      customer: linked,
      refreshed: true,
    };
  } catch {
    clearSessionCookies(cookies, url);
    return null;
  }
}

/**
 * Proyección mínima segura del perfil B2C (nunca expone `metadata`, `tenant_id` ni campos internos).
 */
export function toSafeCustomerProfile(
  customer: CustomerAccountView
): SafeCustomerProfile {
  const providers = Array.isArray(customer.identities)
    ? Array.from(new Set(customer.identities.map((i) => i.provider)))
    : [];

  return {
    id: customer.id,
    email: customer.email,
    fullName: customer.full_name?.trim() || "",
    emailVerified: isCustomerEmailVerified(customer),
    hasPassword: Boolean(customer.has_password),
    hasCrmProfile: Boolean(customer.crm_client_id),
    providers,
    lastLoginAt: customer.last_login_at ?? null,
  };
}

/**
 * Proyección mínima segura de citas (omite `notes` internas, `metadata`, `created_by`, etc.).
 */
export function toSafeCustomerBooking(booking: Booking): SafeCustomerBooking {
  return {
    id: booking.id,
    bookingCode: booking.booking_code,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    timezone: booking.timezone || "America/Santiago",
    status: booking.status,
    totalPrice: booking.total_price,
    totalDurationMinutes: booking.total_duration_minutes,
    currency: booking.currency || "CLP",
    items: Array.isArray(booking.items)
      ? booking.items.map((item) => ({
          name: item.name_snapshot,
          quantity: item.quantity,
          durationMinutes: item.duration_minutes_snapshot,
          lineTotal: item.line_total,
        }))
      : [],
  };
}

/**
 * Proyección mínima segura de facturas/comprobantes (omite `notes` y `metadata` internos).
 */
export function toSafeCustomerInvoice(invoice: Invoice): SafeCustomerInvoice {
  const breakdown = computeInvoiceTaxBreakdown(invoice);
  const canPayOnline =
    (invoice.status === "OPEN" || invoice.status === "PARTIALLY_PAID") &&
    breakdown.amountDue > 0;
  const reusableCheckoutUrl = canPayOnline
    ? resolveReusableCheckoutUrl(invoice, breakdown.amountDue)
    : null;

  return {
    id: invoice.id,
    invoiceNumber: invoice.invoice_number,
    status: invoice.status,
    currency: invoice.currency || "CLP",
    minorUnitDecimals: invoice.minor_unit_decimals ?? 0,
    netAmount: breakdown.netAmount,
    discountTotal: breakdown.discountTotal,
    taxTotal: breakdown.taxTotal,
    totalAmount: breakdown.totalAmount,
    amountPaid: breakdown.amountPaid,
    amountRefunded: breakdown.amountRefunded,
    amountDue: breakdown.amountDue,
    dueAt: invoice.due_at,
    paidAt: invoice.paid_at,
    createdAt: invoice.created_at,
    canPayOnline,
    reusableCheckoutUrl,
    items: Array.isArray(invoice.items)
      ? invoice.items.map((item) => ({
          description: item.description_snapshot,
          quantity: item.quantity,
          unitPrice: item.unit_price_snapshot,
          discountAmount: item.discount_amount_snapshot,
          lineSubtotal: item.line_subtotal,
          lineTax: item.line_tax,
          lineTotal: item.line_total,
          taxRateBps: item.tax_rate_bps,
          taxIncluded: item.tax_included,
        }))
      : [],
  };
}

/**
 * Proyección mínima segura de abonos/pagos (omite `raw_provider_payload`).
 */
export function toSafeCustomerPayment(
  payment: PaymentTransaction
): SafeCustomerPayment {
  return {
    id: payment.id,
    invoiceId: payment.invoice_id,
    status: payment.status,
    paymentSource: payment.payment_source,
    paymentMethodType: payment.payment_method_type,
    amount: payment.amount,
    currency: payment.currency || "CLP",
    reference: payment.reference,
    processedAt: payment.processed_at,
    createdAt: payment.created_at,
  };
}

/**
 * Proyección mínima segura de suscripciones/membresías (omite `metadata` interno).
 */
export function toSafeCustomerSubscription(
  sub: Subscription,
  planNameById: Map<string, { name: string; billingInterval: string | null }>
): SafeCustomerSubscription {
  const planInfo = planNameById.get(sub.plan_id);
  return {
    id: sub.id,
    subscriptionCode: sub.subscription_code,
    planName: planInfo?.name || "Membresía de bienestar",
    billingInterval: planInfo?.billingInterval ?? null,
    status: sub.status,
    amount: sub.amount_snapshot,
    discountAmount: sub.discount_amount_snapshot,
    currency: sub.currency || "CLP",
    currentPeriodStart: sub.current_period_start,
    currentPeriodEnd: sub.current_period_end,
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
  };
}
