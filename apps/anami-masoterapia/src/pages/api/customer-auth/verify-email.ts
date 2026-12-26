import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeTenantSlug,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../lib/customer-runtime";
import { normalizeSixDigitCode } from "../../../lib/customer-billing";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const client = buildRuntimeIkedaClient(locals);
  const tenantSlug = getRuntimeTenantSlug(locals);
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
