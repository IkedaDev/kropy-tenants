import {
  SYSTEM_EMAIL_TEMPLATE_KEYS,
  type IkedaClient,
  type IssuedCustomerAuthDelivery,
  type SendSystemTemplateEmailPayload,
} from "@ikedadev/sdk";
import { isModuleDisabledApiError } from "./customer-runtime";

const DEFAULT_SITE_NAME = "Anami Masoterapia";
const DEFAULT_CUSTOMER_NAME = "Cliente";
const DEFAULT_EXPIRES_IN_MINUTES = 15;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function resolveCustomerName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_CUSTOMER_NAME;
}

export function computeExpiresInMinutes(
  expiresAt: string,
  nowMs: number = Date.now(),
  fallbackMinutes: number = DEFAULT_EXPIRES_IN_MINUTES
): number {
  const parsedMs = Date.parse(expiresAt);
  if (!Number.isFinite(parsedMs)) {
    return fallbackMinutes;
  }
  return Math.max(1, Math.round((parsedMs - nowMs) / 60_000));
}

export interface CustomerWelcomeEmailParams {
  customerAccountId?: string | null;
  email: string;
  fullName?: string | null;
  origin: string;
  siteName?: string;
}

export function buildCustomerAuthEmailPayload(
  delivery: IssuedCustomerAuthDelivery,
  origin: string,
  siteName: string = DEFAULT_SITE_NAME,
  nowMs: number = Date.now()
): SendSystemTemplateEmailPayload {
  const normalizedSiteName = siteName.trim() || DEFAULT_SITE_NAME;
  const customerName = resolveCustomerName(delivery.full_name);
  const expiresInMinutes = computeExpiresInMinutes(delivery.expires_at, nowMs);
  const idempotencyKey = `ca-${delivery.purpose.toLowerCase()}-${delivery.customer_account_id}-${delivery.expires_at}`;
  const metadata = {
    source: "anami-customer-portal",
    purpose: delivery.purpose,
  };

  if (delivery.purpose === "LOGIN_OTP") {
    return {
      to: [delivery.email],
      template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_LOGIN_OTP,
      variables: {
        otp_code: delivery.code,
        customer_name: customerName,
        tenant_name: normalizedSiteName,
        expires_in_minutes: expiresInMinutes,
      },
      idempotency_key: idempotencyKey,
      metadata,
    };
  }

  if (delivery.purpose === "VERIFY_EMAIL") {
    const verifyUrl = `${origin}/ingresar?verify=1&email=${encodeURIComponent(
      delivery.email
    )}&code=${encodeURIComponent(delivery.code)}`;

    return {
      to: [delivery.email],
      template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_VERIFY_EMAIL,
      variables: {
        verify_url: verifyUrl,
        otp_code: delivery.code,
        customer_name: customerName,
        tenant_name: normalizedSiteName,
        expires_in_minutes: expiresInMinutes,
      },
      idempotency_key: idempotencyKey,
      metadata,
    };
  }

  const resetUrl = `${origin}/activar-cuenta?token=${encodeURIComponent(
    delivery.code
  )}&email=${encodeURIComponent(delivery.email)}`;

  return {
    to: [delivery.email],
    template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_RESET_PASSWORD,
    variables: {
      reset_url: resetUrl,
      customer_name: customerName,
      tenant_name: normalizedSiteName,
      expires_in_minutes: expiresInMinutes,
    },
    idempotency_key: idempotencyKey,
    metadata,
  };
}

export function buildCustomerWelcomeEmailPayload(
  params: CustomerWelcomeEmailParams
): SendSystemTemplateEmailPayload<"auth.customer.welcome"> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const normalizedSiteName = params.siteName?.trim() || DEFAULT_SITE_NAME;
  const accountIdentifier = params.customerAccountId?.trim() || normalizedEmail;

  return {
    to: [normalizedEmail],
    template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_WELCOME,
    variables: {
      customer_name: resolveCustomerName(params.fullName),
      tenant_name: normalizedSiteName,
      login_url: `${params.origin}/ingresar`,
    },
    idempotency_key: `welcome:${accountIdentifier}`,
    metadata: {
      source: "anami-customer-portal",
      purpose: "WELCOME",
    },
  };
}

export async function dispatchCustomerAuthEmail(
  client: IkedaClient,
  delivery: IssuedCustomerAuthDelivery,
  origin: string,
  siteName: string = DEFAULT_SITE_NAME
): Promise<{ sent: boolean; moduleDisabled?: boolean }> {
  const payload = buildCustomerAuthEmailPayload(delivery, origin, siteName);

  try {
    await client.notifications.sendEmail(payload);
    return { sent: true };
  } catch (error) {
    if (isModuleDisabledApiError(error)) {
      console.warn(
        "[customer-email] Módulo notifications desactivado (403 MODULE_DISABLED); omitiendo envío.",
        { purpose: delivery.purpose, templateKey: payload.template_key }
      );
      return { sent: false, moduleDisabled: true };
    }

    console.warn("[customer-email] No se pudo despachar correo vía notifications-api:", {
      purpose: delivery.purpose,
      templateKey: payload.template_key,
      message: error instanceof Error ? error.message : String(error),
    });

    // Jamás exponer códigos en respuesta HTTP ni en logs de producción.
    if (import.meta.env.DEV) {
      console.info(
        `[customer-email][DEV FALLBACK] purpose=${delivery.purpose} email=${delivery.email} code=${delivery.code}`
      );
    }

    return { sent: false };
  }
}

export async function dispatchCustomerWelcomeEmail(
  client: IkedaClient,
  params: CustomerWelcomeEmailParams
): Promise<{ sent: boolean; moduleDisabled?: boolean }> {
  const payload = buildCustomerWelcomeEmailPayload(params);

  try {
    await client.notifications.sendEmail(payload);
    return { sent: true };
  } catch (error) {
    if (isModuleDisabledApiError(error)) {
      console.warn(
        "[customer-email] Módulo notifications desactivado (403 MODULE_DISABLED); omitiendo bienvenida.",
        { templateKey: payload.template_key }
      );
      return { sent: false, moduleDisabled: true };
    }

    console.warn("[customer-email] No se pudo despachar correo de bienvenida:", {
      templateKey: payload.template_key,
      message: error instanceof Error ? error.message : String(error),
    });

    return { sent: false };
  }
}
