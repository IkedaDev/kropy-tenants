import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeTenantSlug,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../../lib/customer-runtime";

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

  let body: { email?: unknown; token?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Solicitud inválida." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (!email || !token) {
    return jsonNoStore(
      { error: "Faltan datos del enlace de activación. Solicita uno nuevo." },
      400
    );
  }

  if (newPassword.length < 8) {
    return jsonNoStore(
      { error: "La contraseña debe tener al menos 8 caracteres." },
      400
    );
  }

  try {
    await client.customerAuth.resetPassword(tenantSlug, {
      email,
      token,
      new_password: newPassword,
    });
    return jsonNoStore({
      ok: true,
      message:
        "Tu contraseña se guardó correctamente. Ya puedes ingresar a tu cuenta.",
    });
  } catch (error) {
    const mapped = mapCustomerAuthErrorToSpanish(error);
    return jsonNoStore(
      { error: mapped.message, code: mapped.code },
      mapped.status
    );
  }
};
