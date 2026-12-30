import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeCustomerPortalState,
  getRuntimeTenantSlug,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../lib/customer-runtime";
import { normalizeSixDigitCode } from "../../../lib/customer-billing";
import { dispatchCustomerWelcomeEmail } from "../../../lib/customer-email";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const client = await buildRuntimeIkedaClient(locals);
  const tenantSlug = await getRuntimeTenantSlug(locals);
  if (!client || !tenantSlug) {
    return jsonNoStore(
      { error: "El portal de clientes no está disponible en este momento." },
      503
    );
  }

  let body: { email?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Solicitud inválida." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code =
    typeof body.code === "string" ? normalizeSixDigitCode(body.code) : "";

  if (!email || code.length !== 6) {
    return jsonNoStore(
      { error: "Ingresa tu correo y el código numérico de 6 dígitos." },
      400
    );
  }

  try {
    await client.customerAuth.verifyEmail(tenantSlug, { email, code });

    // Envío de bienvenida best-effort e idempotente (nunca bloquea la verificación).
    let customerAccountId: string | undefined;
    let fullName: string | null = null;
    let siteName = "Anami Masoterapia";

    try {
      const [portalState, accountsResult] = await Promise.all([
        getRuntimeCustomerPortalState(locals, client),
        client.customerAuth.listAccounts({ q: email, page: 1, limit: 10 }),
      ]);
      if (portalState.config?.tenant_name) {
        siteName = portalState.config.tenant_name;
      }
      const matched = accountsResult.data.find(
        (account) => account.email.trim().toLowerCase() === email
      );
      if (matched) {
        customerAccountId = matched.id;
        fullName = matched.full_name;
      }
    } catch {
      // Fallback silencioso: dispatchCustomerWelcomeEmail usará email como clave y "Cliente" como nombre.
    }

    await dispatchCustomerWelcomeEmail(client, {
      customerAccountId,
      email,
      fullName,
      origin: url.origin,
      siteName,
    });

    return jsonNoStore({
      ok: true,
      message: "Tu correo fue verificado correctamente. Ya puedes iniciar sesión.",
    });
  } catch (error) {
    const mapped = mapCustomerAuthErrorToSpanish(error);
    return jsonNoStore(
      { error: mapped.message, code: mapped.code },
      mapped.status
    );
  }
};
