import type { APIRoute } from "astro";
import { sanitizeSafeUrl } from "@kropy/astro-kit";
import {
  assertSameOriginOrResponse,
  buildRuntimeIkedaClient,
  getRuntimeCustomerPortalState,
  isAllowedOAuthProvider,
  jsonNoStore,
  mapCustomerAuthErrorToSpanish,
} from "../../../../../lib/customer-runtime";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, locals, url }) => {
  const csrfError = assertSameOriginOrResponse(request, url);
  if (csrfError) return csrfError;

  const provider = params.provider?.trim().toLowerCase();
  if (!isAllowedOAuthProvider(provider)) {
    return jsonNoStore(
      { error: "Proveedor de inicio de sesión no soportado." },
      400
    );
  }

  const client = await buildRuntimeIkedaClient(locals);
  const portalState = await getRuntimeCustomerPortalState(locals, client);
  if (!client || !portalState.available || !portalState.tenantSlug || !portalState.config) {
    return jsonNoStore(
      { error: "El portal de clientes no está disponible en este momento." },
      503
    );
  }

  const providerEnabled = portalState.config.oauth_providers.some(
    (p) => p.provider === provider && p.is_enabled
  );
  if (!providerEnabled) {
    return jsonNoStore(
      { error: "Este método de inicio de sesión no está habilitado." },
      403
    );
  }

  // `redirect_uri` derivado exclusivamente desde `url.origin` del servidor.
  const redirectUri = `${url.origin}/auth/callback/${provider}`;

  try {
    const started = await client.customerAuth.oauthStart(
      portalState.tenantSlug,
      provider,
      { redirect_uri: redirectUri }
    );
    const safeAuthUrl = sanitizeSafeUrl(started.authorization_url, {
      allowHttp: false,
      allowRelative: false,
    });
    if (!safeAuthUrl) {
      return jsonNoStore(
        { error: "No pudimos iniciar el acceso externo de forma segura." },
        502
      );
    }

    return jsonNoStore({
      ok: true,
      authorizationUrl: safeAuthUrl,
    });
  } catch (error) {
    const mapped = mapCustomerAuthErrorToSpanish(error);
    return jsonNoStore(
      { error: mapped.message, code: mapped.code },
      mapped.status
    );
  }
};
