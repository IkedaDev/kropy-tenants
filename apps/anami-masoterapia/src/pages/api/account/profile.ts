import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../lib/customer-runtime";
import {
  getAuthenticatedCustomer,
  toSafeCustomerProfile,
} from "../../../lib/customer-session";

export const prerender = false;

export const GET: APIRoute = async ({ locals, cookies, url }) => {
  const client = await buildRuntimeIkedaClient(locals);
  if (!client) {
    return jsonNoStore({ authenticated: false, customer: null }, 200);
  }

  const session = await getAuthenticatedCustomer(client, cookies, url);
  if (!session) {
    return jsonNoStore({ authenticated: false, customer: null }, 200);
  }

  return jsonNoStore(
    {
      authenticated: true,
      customer: toSafeCustomerProfile(session.customer),
    },
    200
  );
};

export const PATCH: APIRoute = async ({ request, locals, cookies, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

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

  let body: { fullName?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Solicitud inválida." }, 400);
  }

  const fullName =
    typeof body.fullName === "string" ? body.fullName.trim() : "";

  if (fullName.length < 2 || fullName.length > 120) {
    return jsonNoStore(
      { error: "Ingresa tu nombre completo (entre 2 y 120 caracteres)." },
      400
    );
  }

  try {
    const updated = await client.customerAuth.updateMe(session.accessToken, {
      full_name: fullName,
    });
    return jsonNoStore({
      ok: true,
      customer: toSafeCustomerProfile(updated),
    });
  } catch (error) {
    const mapped = mapCustomerAuthErrorToSpanish(error);
    return jsonNoStore(
      { error: mapped.message, code: mapped.code },
      mapped.status
    );
  }
};
