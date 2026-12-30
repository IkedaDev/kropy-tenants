import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeCustomerPortalState,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../lib/customer-runtime";
import {
  setSessionCookies,
  toSafeCustomerProfile,
} from "../../../lib/customer-session";
import {
  dispatchCustomerAuthEmail,
  dispatchCustomerWelcomeEmail,
} from "../../../lib/customer-email";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const client = await buildRuntimeIkedaClient(locals);
  const portalState = await getRuntimeCustomerPortalState(locals, client);
  if (!client || !portalState.available || !portalState.tenantSlug || !portalState.config) {
    return jsonNoStore(
      { error: "El portal de clientes no está disponible en este momento." },
      503
    );
  }

  if (!portalState.config.allow_self_registration) {
    return jsonNoStore(
      {
        error:
          "El registro abierto no está habilitado. Tu acceso es creado directamente por el equipo de Anami Masoterapia.",
        code: "SELF_REGISTRATION_DISABLED",
      },
      403
    );
  }

  let body: { email?: unknown; password?: unknown; fullName?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Solicitud inválida." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const fullName =
    typeof body.fullName === "string" ? body.fullName.trim() : undefined;

  if (!email || password.length < 8) {
    return jsonNoStore(
      {
        error:
          "Ingresa un correo válido y una contraseña de al menos 8 caracteres.",
      },
      400
    );
  }

  try {
    const tokens = await client.customerAuth.register(portalState.tenantSlug, {
      email,
      password,
      ...(fullName ? { full_name: fullName } : {}),
    });

    const requiresVerification =
      portalState.config.require_email_verification &&
      !tokens.customer.email_verified_at;

    if (requiresVerification) {
      try {
        const verification = await client.customerAuth.requestEmailVerification(
          portalState.tenantSlug,
          email
        );
        if (verification.issued && verification.delivery) {
          await dispatchCustomerAuthEmail(
            client,
            verification.delivery,
            url.origin,
            portalState.config.tenant_name || "Anami Masoterapia"
          );
        }
      } catch (verifyError) {
        console.warn("[customer-auth/register] No se pudo emitir código de verificación:", {
          message:
            verifyError instanceof Error
              ? verifyError.message
              : String(verifyError),
        });
      }

      return jsonNoStore({
        ok: true,
        requiresEmailVerification: true,
        email,
      });
    }

    setSessionCookies(cookies, tokens, url);

    await dispatchCustomerWelcomeEmail(client, {
      customerAccountId: tokens.customer.id,
      email: tokens.customer.email,
      fullName: tokens.customer.full_name,
      origin: url.origin,
      siteName: portalState.config.tenant_name || "Anami Masoterapia",
    });

    return jsonNoStore({
      ok: true,
      requiresEmailVerification: false,
      customer: toSafeCustomerProfile(tokens.customer),
    });
  } catch (error) {
    const mapped = mapCustomerAuthErrorToSpanish(error);
    return jsonNoStore(
      { error: mapped.message, code: mapped.code },
      mapped.status
    );
  }
};
