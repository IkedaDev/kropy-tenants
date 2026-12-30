import type { APIRoute } from "astro";
import { sanitizeSafeUrl } from "@kropy/astro-kit";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  isModuleDisabledApiError,
  jsonNoStore,
} from "../../../../../lib/customer-runtime";
import { getAuthenticatedCustomer } from "../../../../../lib/customer-session";
import {
  assertInvoiceOwnership,
  computeInvoiceTaxBreakdown,
  isForbiddenManualProvider,
  mapCheckoutErrorToSpanish,
  resolveReusableCheckoutUrl,
} from "../../../../../lib/customer-billing";

export const prerender = false;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST: APIRoute = async ({ params, request, locals, cookies, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const invoiceId = params.id?.trim() ?? "";
  if (!UUID_REGEX.test(invoiceId)) {
    return jsonNoStore({ error: "Comprobante no válido." }, 400);
  }

  const client = await buildRuntimeIkedaClient(locals);
  if (!client) {
    return jsonNoStore(
      { error: "El portal de clientes no está disponible en este momento." },
      503
    );
  }

  const session = await getAuthenticatedCustomer(client, cookies, url);
  if (!session) {
    return jsonNoStore(
      { error: "Tu sesión expiró. Vuelve a iniciar sesión." },
      401
    );
  }

  const crmClientId = session.customer.crm_client_id;
  if (!crmClientId) {
    return jsonNoStore(
      { error: "No encontramos el comprobante solicitado en tu cuenta." },
      404
    );
  }

  let invoice;
  try {
    invoice = await client.billing.getInvoice(invoiceId);
  } catch (error) {
    if (isModuleDisabledApiError(error)) {
      return jsonNoStore(
        { error: "El módulo de pagos no está disponible en este momento." },
        403
      );
    }
    return jsonNoStore(
      { error: "No encontramos el comprobante solicitado." },
      404
    );
  }

  // Anti-IDOR estricto: el comprobante debe pertenecer al `crm_client_id` de `getMe`.
  if (!assertInvoiceOwnership(invoice, crmClientId)) {
    return jsonNoStore(
      { error: "No encontramos el comprobante solicitado." },
      404
    );
  }

  const breakdown = computeInvoiceTaxBreakdown(invoice);
  if (
    (invoice.status !== "OPEN" && invoice.status !== "PARTIALLY_PAID") ||
    breakdown.amountDue <= 0
  ) {
    return jsonNoStore(
      { error: "Este comprobante ya no tiene saldo pendiente por pagar." },
      409
    );
  }

  // Reutilizar checkout_url solo si es https:// y coincide exactamente con amountDue.
  const reusableUrl = resolveReusableCheckoutUrl(invoice, breakdown.amountDue);
  if (reusableUrl) {
    return jsonNoStore({
      ok: true,
      checkoutUrl: reusableUrl,
      reused: true,
    });
  }

  const receiptReturnUrl = `${url.origin}/mi-cuenta/comprobante/${encodeURIComponent(invoiceId)}`;

  try {
    const transaction = await client.billing.checkoutInvoice(invoiceId, {
      payment_source: "GATEWAY",
      amount: breakdown.amountDue,
      payer_email: session.customer.email,
      success_url: `${receiptReturnUrl}?pago=aprobado`,
      pending_url: `${receiptReturnUrl}?pago=pendiente`,
      failure_url: `${receiptReturnUrl}?pago=rechazado`,
    });

    if (isForbiddenManualProvider(transaction.gateway_provider)) {
      return jsonNoStore(
        {
          error:
            "En este momento el pago en línea no está habilitado. Puedes coordinar el pago directamente con Anami por WhatsApp.",
        },
        422
      );
    }

    const safeCheckoutUrl = sanitizeSafeUrl(transaction.checkout_url, {
      allowHttp: false,
      allowRelative: false,
    });

    if (!safeCheckoutUrl || !safeCheckoutUrl.startsWith("https://")) {
      return jsonNoStore(
        {
          error:
            "En este momento no hay una pasarela de pago en línea disponible. Puedes coordinar el pago directamente con Anami por WhatsApp.",
        },
        422
      );
    }

    return jsonNoStore({
      ok: true,
      checkoutUrl: safeCheckoutUrl,
      reused: false,
    });
  } catch (error) {
    const mapped = mapCheckoutErrorToSpanish(error);
    return jsonNoStore({ error: mapped.message }, mapped.status);
  }
};
