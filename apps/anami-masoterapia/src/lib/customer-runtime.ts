import {
  createIkedaClient,
  IkedaApiError,
  type CustomerAuthPublicConfig,
  type IkedaClient,
} from "@ikedadev/sdk";

interface CloudflareRuntimeLocals {
  runtime?: {
    env?: Record<string, string | undefined>;
  };
}

export type RuntimeEnvKey =
  | "IKEDA_API_URL"
  | "IKEDA_API_KEY"
  | "IKEDA_TENANT_SLUG";

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  Vary: "Cookie",
};

export interface CustomerPortalRuntimeState {
  available: boolean;
  reason: "ok" | "disabled" | "unconfigured" | "error";
  tenantSlug: string | null;
  config: CustomerAuthPublicConfig | null;
}

async function readCloudflareWorkersEnv(
  key: RuntimeEnvKey
): Promise<string | undefined> {
  try {
    const cfWorkers = (await import("cloudflare:workers")) as {
      env?: Record<string, string | undefined>;
    };
    const val = cfWorkers?.env?.[key]?.trim();
    if (val) return val;
  } catch {
    // Not running inside Cloudflare Workers runtime (e.g. local Node dev or tests)
  }
  return undefined;
}

export async function readRuntimeEnv(
  locals: unknown,
  key: RuntimeEnvKey
): Promise<string | undefined> {
  const fromCfWorkers = await readCloudflareWorkersEnv(key);
  if (fromCfWorkers) return fromCfWorkers;

  const runtimeEnv = (locals as CloudflareRuntimeLocals | undefined)?.runtime
    ?.env;
  const fromRuntime = runtimeEnv?.[key]?.trim();
  if (fromRuntime) return fromRuntime;

  const fromProcess =
    typeof process !== "undefined" ? process.env[key]?.trim() : undefined;
  if (fromProcess) return fromProcess;

  if (import.meta.env.DEV) {
    const fromViteDev = (
      import.meta.env as Record<string, string | undefined>
    )[key]?.trim();
    if (fromViteDev) return fromViteDev;
  }

  return undefined;
}

export async function getRuntimeTenantSlug(
  locals: unknown
): Promise<string | null> {
  const slug = await readRuntimeEnv(locals, "IKEDA_TENANT_SLUG");
  return slug && slug.length > 0 ? slug : null;
}

export async function buildRuntimeIkedaClient(
  locals: unknown
): Promise<IkedaClient | null> {
  const [baseUrl, apiKey] = await Promise.all([
    readRuntimeEnv(locals, "IKEDA_API_URL"),
    readRuntimeEnv(locals, "IKEDA_API_KEY"),
  ]);
  if (!baseUrl || !apiKey) {
    return null;
  }

  return createIkedaClient({
    routing: {
      mode: "monolith",
      baseUrl,
    },
    auth: {
      type: "apiKey",
      apiKey,
    },
    // En Cloudflare Workers (`workerd`), invocar `globalThis.fetch` como método de otra instancia
    // lanza `TypeError: Illegal invocation`.
    fetch: (input, init) => globalThis.fetch(input, init),
    timeoutMs: 10_000,
  });
}

export function isModuleDisabledApiError(error: unknown): boolean {
  return (
    error instanceof IkedaApiError &&
    error.status === 403 &&
    error.code === "MODULE_DISABLED"
  );
}

export async function getRuntimeCustomerPortalState(
  locals: unknown,
  existingClient?: IkedaClient | null
): Promise<CustomerPortalRuntimeState> {
  const [tenantSlug, client] = await Promise.all([
    getRuntimeTenantSlug(locals),
    existingClient !== undefined
      ? Promise.resolve(existingClient)
      : buildRuntimeIkedaClient(locals),
  ]);

  if (!client || !tenantSlug) {
    return {
      available: false,
      reason: "unconfigured",
      tenantSlug,
      config: null,
    };
  }

  try {
    const config = await client.customerAuth.getPublicConfig(tenantSlug);
    return {
      available: true,
      reason: "ok",
      tenantSlug,
      config,
    };
  } catch (error) {
    if (
      isModuleDisabledApiError(error) ||
      (error instanceof IkedaApiError &&
        (error.status === 403 || error.status === 404))
    ) {
      return {
        available: false,
        reason: "disabled",
        tenantSlug,
        config: null,
      };
    }

    console.error("[customer-portal] Error consultando getPublicConfig", {
      message: error instanceof Error ? error.message : String(error),
    });
    return {
      available: false,
      reason: "error",
      tenantSlug,
      config: null,
    };
  }
}

export function applyNoStoreHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    headers.set(key, value);
  }
}

export function jsonNoStore(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...NO_STORE_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

/**
 * Validación CSRF estricta para endpoints mutadores (`POST`, `PATCH`, `DELETE`).
 * Exige que `Origin` (o `Referer` si `Origin` no existe) coincida exactamente con `url.origin`.
 */
export function isValidSameOriginRequest(request: Request, url: URL): boolean {
  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    try {
      return new URL(originHeader).origin === url.origin;
    } catch {
      return false;
    }
  }

  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin === url.origin;
    } catch {
      return false;
    }
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim();
  if (secFetchSite === "same-origin") {
    return true;
  }

  return false;
}

export function assertSameOriginOrResponse(
  request: Request,
  url: URL
): Response | null {
  if (!isValidSameOriginRequest(request, url)) {
    return jsonNoStore(
      {
        error: "Solicitud bloqueada por verificación de origen.",
        code: "CSRF_ORIGIN_MISMATCH",
      },
      403
    );
  }
  return null;
}

export function isAllowedOAuthProvider(
  provider: string | undefined
): provider is "google" | "facebook" {
  return provider === "google" || provider === "facebook";
}

export function mapCustomerAuthErrorToSpanish(error: unknown): {
  status: number;
  code: string;
  message: string;
} {
  if (error instanceof IkedaApiError) {
    const code = error.code || "CUSTOMER_AUTH_ERROR";
    switch (code) {
      case "MODULE_DISABLED":
        return {
          status: 403,
          code,
          message: "El portal de clientes no se encuentra disponible en este momento.",
        };
      case "SELF_REGISTRATION_DISABLED":
        return {
          status: 403,
          code,
          message:
            "El registro abierto no está habilitado. Tu acceso es creado directamente por el equipo de Anami Masoterapia.",
        };
      case "ACCOUNT_LINK_REQUIRED":
        return {
          status: 409,
          code,
          message:
            "Ya existe una cuenta registrada con este correo. Inicia sesión con tu contraseña o código de acceso para vincular este método.",
        };
      case "OAUTH_EMAIL_REQUIRED":
        return {
          status: 422,
          code,
          message:
            "No recibimos un correo electrónico desde tu proveedor social. Intenta ingresar con correo y código o contraseña.",
        };
      case "EMAIL_NOT_VERIFIED":
        return {
          status: 403,
          code,
          message:
            "Tu correo aún no está verificado. Ingresa el código de 6 dígitos que enviamos a tu casilla.",
        };
      case "INVALID_CREDENTIALS":
        return {
          status: 401,
          code,
          message: "El correo o la contraseña no son correctos.",
        };
      case "INVALID_TOKEN":
      case "TOKEN_EXPIRED":
      case "INVALID_OTP":
      case "OTP_EXPIRED":
        return {
          status: 400,
          code,
          message:
            "El código o enlace es inválido o expiró. Solicita uno nuevo para continuar.",
        };
      case "EMAIL_ALREADY_EXISTS":
      case "CONFLICT":
        return {
          status: 409,
          code,
          message:
            "Ya existe una cuenta con ese correo. Puedes iniciar sesión o activar tu contraseña.",
        };
      case "RATE_LIMITED":
      case "TOO_MANY_REQUESTS":
        return {
          status: 429,
          code,
          message:
            "Realizaste demasiados intentos seguidos. Espera unos minutos antes de volver a intentar.",
        };
      default:
        if (error.status === 401) {
          return {
            status: 401,
            code,
            message: "Tu sesión expiró o las credenciales no son válidas.",
          };
        }
        if (error.status === 429) {
          return {
            status: 429,
            code,
            message:
              "Realizaste demasiados intentos seguidos. Espera unos minutos antes de volver a intentar.",
          };
        }
        return {
          status: error.status >= 400 && error.status < 500 ? error.status : 502,
          code,
          message:
            "No pudimos completar la solicitud en este momento. Intenta nuevamente.",
        };
    }
  }

  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message:
      "Ocurrió un inconveniente temporal. Por favor intenta nuevamente en unos instantes.",
  };
}
