import type { APIRoute } from "astro";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  jsonNoStore,
} from "../../../lib/customer-runtime";
import {
  clearSessionCookies,
  REFRESH_TOKEN_COOKIE,
} from "../../../lib/customer-session";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const refreshToken = cookies.get(REFRESH_TOKEN_COOKIE)?.value?.trim();
  const client = await buildRuntimeIkedaClient(locals);

  if (client && refreshToken) {
    try {
      await client.customerAuth.logout(refreshToken);
    } catch {
      // Cerramos la sesión local incluso si el token ya estaba revocado/expirado.
    }
  }

  clearSessionCookies(cookies, url);
  return jsonNoStore({ ok: true });
};
