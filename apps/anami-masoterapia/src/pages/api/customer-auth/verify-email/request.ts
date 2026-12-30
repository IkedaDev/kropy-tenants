import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeCustomerPortalState,
  jsonNoStore,
} from "../../../../lib/customer-runtime";
import { dispatchCustomerAuthEmail } from "../../../../lib/customer-email";

export const prerender = false;

const NEUTRAL_VERIFICATION_MESSAGE =
  "Si tu correo está registrado y pendiente de verificación, te enviamos un nuevo código de 6 dígitos.";

export const POST: APIRoute = async ({ request, locals, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const client = await buildRuntimeIkedaClient(locals);
  const portalState = await getRuntimeCustomerPortalState(locals, client);
  if (!client || !portalState.available || !portalState.tenantSlug) {
    return jsonNoStore(
      { error: "El portal de clientes no está disponible en este momento." },
      503
    );
  }

  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Solicitud inválida." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !email.includes("@")) {
    return jsonNoStore({ error: "Ingresa un correo electrónico válido." }, 400);
  }

  try {
    const issued = await client.customerAuth.requestEmailVerification(
      portalState.tenantSlug,
      email
    );
    if (issued.issued && issued.delivery) {
      await dispatchCustomerAuthEmail(
        client,
        issued.delivery,
        url.origin,
        portalState.config?.tenant_name || "Anami Masoterapia"
      );
    }
  } catch (error) {
    console.warn("[customer-auth/verify-email/request] Error no bloqueante:", {
      message: error instanceof Error ? error.message : String(error),
    });
  }

  return jsonNoStore({
    ok: true,
    message: NEUTRAL_VERIFICATION_MESSAGE,
  });
};
