import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeTenantSlug,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../../lib/customer-runtime";
import {
  setSessionCookies,
  toSafeCustomerProfile,
} from "../../../../lib/customer-session";
import { normalizeSixDigitCode } from "../../../../lib/customer-billing";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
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
    const tokens = await client.customerAuth.verifyOtp(tenantSlug, {
      email,
      code,
    });
    setSessionCookies(cookies, tokens, url);
    return jsonNoStore({
      ok: true,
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
