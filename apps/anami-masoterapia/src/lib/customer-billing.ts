import { IkedaApiError, type Invoice } from "@ikedadev/sdk";
import { sanitizeSafeUrl } from "@kropy/astro-kit";

export interface InvoiceTaxBreakdown {
  netAmount: number;
  taxAmount: number;
  taxTotal: number;
  discountTotal: number;
  totalAmount: number;
  amountPaid: number;
  amountRefunded: number;
  amountDue: number;
  taxIncluded: boolean;
  taxRateBps: number;
  taxRatePercentLabel: string;
}

export function normalizeSixDigitCode(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

export function isForbiddenManualProvider(
  provider: string | null | undefined
): boolean {
  if (!provider) return false;
  return provider.trim().toUpperCase() === "MANUAL";
}

export function assertInvoiceOwnership(
  invoice: Pick<Invoice, "client_id"> | null | undefined,
  crmClientId: string | null | undefined
): boolean {
  if (!invoice?.client_id || !crmClientId) return false;
  return invoice.client_id.trim() === crmClientId.trim();
}

/**
 * Calcula el desglose Neto / IVA / Total y saldo pendiente respetando
 * `tax_included` y `tax_rate_bps` de los ítems de la factura.
 */
export function computeInvoiceTaxBreakdown(
  invoice: Pick<
    Invoice,
    | "subtotal"
    | "discount_total"
    | "tax_total"
    | "total_amount"
    | "amount_paid"
    | "amount_refunded"
    | "items"
  >
): InvoiceTaxBreakdown {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const firstTaxableItem =
    items.find((item) => item.tax_rate_bps > 0) ?? items[0];

  const taxIncluded = Boolean(firstTaxableItem?.tax_included);
  const taxRateBps =
    typeof firstTaxableItem?.tax_rate_bps === "number" &&
    Number.isFinite(firstTaxableItem.tax_rate_bps)
      ? Math.max(0, firstTaxableItem.tax_rate_bps)
      : 0;

  const totalAmount = Math.max(0, invoice.total_amount ?? 0);
  const discountTotal = Math.max(0, invoice.discount_total ?? 0);
  const amountPaid = Math.max(0, invoice.amount_paid ?? 0);
  const amountRefunded = Math.max(0, invoice.amount_refunded ?? 0);

  let taxAmount = Math.max(0, invoice.tax_total ?? 0);
  let netAmount: number;

  if (taxAmount > 0) {
    netAmount = Math.max(0, totalAmount - taxAmount);
  } else if (taxIncluded && taxRateBps > 0 && totalAmount > 0) {
    netAmount = Math.round((totalAmount * 10_000) / (10_000 + taxRateBps));
    taxAmount = Math.max(0, totalAmount - netAmount);
  } else {
    netAmount = Math.max(0, invoice.subtotal - discountTotal);
    taxAmount = Math.max(0, totalAmount - netAmount);
  }

  const netPaid = Math.max(0, amountPaid - amountRefunded);
  const amountDue = Math.max(0, totalAmount - netPaid);

  const percentValue = taxRateBps / 100;
  const taxRatePercentLabel =
    taxRateBps > 0
      ? Number.isInteger(percentValue)
        ? `${percentValue}%`
        : `${percentValue.toFixed(1)}%`
      : "0%";

  return {
    netAmount,
    taxAmount,
    taxTotal: taxAmount,
    discountTotal,
    totalAmount,
    amountPaid,
    amountRefunded,
    amountDue,
    taxIncluded,
    taxRateBps,
    taxRatePercentLabel,
  };
}

/**
 * Reutiliza `metadata.checkout_url` únicamente si es `https://` válida
 * y `metadata.checkout_amount === amountDue` (con `amountDue > 0`).
 */
export function resolveReusableCheckoutUrl(
  invoice: Pick<Invoice, "metadata">,
  amountDue: number
): string | null {
  if (amountDue <= 0) return null;
  const metadata = invoice.metadata;
  if (!metadata || typeof metadata !== "object") return null;

  const rawUrl = metadata.checkout_url;
  const rawAmount = metadata.checkout_amount;

  if (typeof rawUrl !== "string") return null;
  if (typeof rawAmount !== "number" || rawAmount !== amountDue) return null;

  const safeUrl = sanitizeSafeUrl(rawUrl, {
    allowHttp: false,
    allowRelative: false,
  });

  if (!safeUrl || !safeUrl.startsWith("https://")) {
    return null;
  }

  return safeUrl;
}

export function mapCheckoutErrorToSpanish(error: unknown): {
  status: number;
  message: string;
} {
  if (error instanceof IkedaApiError) {
    const code = (error.code || "").toUpperCase();
    if (
      code === "MODULE_DISABLED" ||
      code === "GATEWAY_NOT_CONFIGURED" ||
      code === "NO_ACTIVE_GATEWAY" ||
      code === "PROVIDER_NOT_CONFIGURED" ||
      error.status === 404 ||
      error.status === 422
    ) {
      return {
        status: 422,
        message:
          "En este momento el pago en línea no está habilitado. Puedes coordinar el pago directamente con Anami por WhatsApp.",
      };
    }

    if (error.status === 409) {
      return {
        status: 409,
        message:
          "Este comprobante ya no tiene saldo pendiente por pagar en línea.",
      };
    }
  }

  return {
    status: 502,
    message:
      "No pudimos iniciar el enlace de pago en línea en este momento. Intenta nuevamente o coordina por WhatsApp.",
  };
}
