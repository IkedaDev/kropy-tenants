import { describe, expect, it, vi } from "vitest";
import {
  IkedaApiError,
  SYSTEM_EMAIL_TEMPLATE_KEYS,
  type IkedaClient,
  type IssuedCustomerAuthDelivery,
} from "@ikedadev/sdk";
import {
  buildCustomerAuthEmailPayload,
  buildCustomerWelcomeEmailPayload,
  computeExpiresInMinutes,
  dispatchCustomerAuthEmail,
  dispatchCustomerWelcomeEmail,
  resolveCustomerName,
} from "./customer-email";

function createMockClient(
  sendEmailImpl: (payload: unknown) => Promise<unknown> = async () => ({ id: "email-1" })
): { client: IkedaClient; sendEmail: ReturnType<typeof vi.fn> } {
  const sendEmail = vi.fn(sendEmailImpl);
  const client = {
    notifications: {
      sendEmail,
    },
  } as unknown as IkedaClient;
  return { client, sendEmail };
}

describe("customer-email helpers y plantillas de sistema", () => {
  const ORIGIN = "https://temucomasajes.cl";
  const NOW_MS = Date.parse("2026-06-01T12:00:00.000Z");

  it("calcula expires_in_minutes con mínimo de 1 minuto y fallback ante fechas inválidas", () => {
    expect(computeExpiresInMinutes("2026-06-01T12:15:00.000Z", NOW_MS)).toBe(15);
    expect(computeExpiresInMinutes("2026-06-01T13:00:00.000Z", NOW_MS)).toBe(60);
    expect(computeExpiresInMinutes("2026-06-01T12:00:10.000Z", NOW_MS)).toBe(1);
    expect(computeExpiresInMinutes("2026-06-01T11:50:00.000Z", NOW_MS)).toBe(1);
    expect(computeExpiresInMinutes("invalid-date", NOW_MS)).toBe(15);
  });

  it("aplica fallback seguro para customer_name cuando falta o está vacío", () => {
    expect(resolveCustomerName("  Camila Pérez  ")).toBe("Camila Pérez");
    expect(resolveCustomerName("   ")).toBe("Cliente");
    expect(resolveCustomerName(null)).toBe("Cliente");
    expect(resolveCustomerName(undefined)).toBe("Cliente");
  });

  it("mapea LOGIN_OTP a SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_LOGIN_OTP sin HTML hardcodeado", () => {
    const delivery: IssuedCustomerAuthDelivery = {
      customer_account_id: "acc-123",
      email: "camila@example.com",
      full_name: "Camila Pérez",
      code: "482910",
      purpose: "LOGIN_OTP",
      expires_at: "2026-06-01T12:10:00.000Z",
    };

    const payload = buildCustomerAuthEmailPayload(
      delivery,
      ORIGIN,
      "Anami Masoterapia",
      NOW_MS
    );

    expect(payload.template_key).toBe(
      SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_LOGIN_OTP
    );
    expect(payload.to).toEqual(["camila@example.com"]);
    expect(payload.variables).toEqual({
      otp_code: "482910",
      customer_name: "Camila Pérez",
      tenant_name: "Anami Masoterapia",
      expires_in_minutes: 10,
    });
    expect(payload.idempotency_key).toBe(
      "ca-login_otp-acc-123-2026-06-01T12:10:00.000Z"
    );
    expect("html" in payload).toBe(false);
    expect("subject" in payload).toBe(false);
  });

  it("mapea RESET_PASSWORD a AUTH_CUSTOMER_RESET_PASSWORD con reset_url y fallback de nombre", () => {
    const delivery: IssuedCustomerAuthDelivery = {
      customer_account_id: "acc-456",
      email: "sofia+test@example.com",
      full_name: null,
      code: "tok_abc123",
      purpose: "RESET_PASSWORD",
      expires_at: "2026-06-01T13:00:00.000Z",
    };

    const payload = buildCustomerAuthEmailPayload(
      delivery,
      ORIGIN,
      "Anami Masoterapia",
      NOW_MS
    );

    expect(payload.template_key).toBe(
      SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_RESET_PASSWORD
    );
    expect(payload.variables).toEqual({
      reset_url:
        "https://temucomasajes.cl/activar-cuenta?token=tok_abc123&email=sofia%2Btest%40example.com",
      customer_name: "Cliente",
      tenant_name: "Anami Masoterapia",
      expires_in_minutes: 60,
    });
    expect(payload.idempotency_key).toBe(
      "ca-reset_password-acc-456-2026-06-01T13:00:00.000Z"
    );
  });

  it("mapea VERIFY_EMAIL a AUTH_CUSTOMER_VERIFY_EMAIL con verify_url accionable y otp_code", () => {
    const delivery: IssuedCustomerAuthDelivery = {
      customer_account_id: "acc-789",
      email: "valeria@example.com",
      full_name: "Valeria Soto",
      code: "739201",
      purpose: "VERIFY_EMAIL",
      expires_at: "2026-06-01T12:20:00.000Z",
    };

    const payload = buildCustomerAuthEmailPayload(
      delivery,
      ORIGIN,
      "Anami Masoterapia",
      NOW_MS
    );

    expect(payload.template_key).toBe(
      SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_VERIFY_EMAIL
    );
    expect(payload.variables).toEqual({
      verify_url:
        "https://temucomasajes.cl/ingresar?verify=1&email=valeria%40example.com&code=739201",
      otp_code: "739201",
      customer_name: "Valeria Soto",
      tenant_name: "Anami Masoterapia",
      expires_in_minutes: 20,
    });
    expect(payload.idempotency_key).toBe(
      "ca-verify_email-acc-789-2026-06-01T12:20:00.000Z"
    );
  });

  it("construye auth.customer.welcome con idempotency_key determinística por cuenta y fallback de customer_name", () => {
    const withId = buildCustomerWelcomeEmailPayload({
      customerAccountId: "acc-999",
      email: "  Elena@Example.com ",
      fullName: "",
      origin: ORIGIN,
      siteName: "Anami Masoterapia",
    });

    expect(withId.template_key).toBe(
      SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_WELCOME
    );
    expect(withId.to).toEqual(["elena@example.com"]);
    expect(withId.variables).toEqual({
      customer_name: "Cliente",
      tenant_name: "Anami Masoterapia",
      login_url: "https://temucomasajes.cl/ingresar",
    });
    expect(withId.idempotency_key).toBe("welcome:acc-999");

    const withoutId = buildCustomerWelcomeEmailPayload({
      email: "elena@example.com",
      fullName: "Elena Rojas",
      origin: ORIGIN,
    });

    expect(withoutId.variables?.customer_name).toBe("Elena Rojas");
    expect(withoutId.variables?.tenant_name).toBe("Anami Masoterapia");
    expect(withoutId.idempotency_key).toBe("welcome:elena@example.com");
  });

  it("propaga payload completo a client.notifications.sendEmail en envíos exitosos", async () => {
    const { client, sendEmail } = createMockClient();
    const delivery: IssuedCustomerAuthDelivery = {
      customer_account_id: "acc-1",
      email: "cliente@example.com",
      full_name: "Ana",
      code: "123456",
      purpose: "LOGIN_OTP",
      expires_at: "2026-06-01T12:15:00.000Z",
    };

    const authResult = await dispatchCustomerAuthEmail(client, delivery, ORIGIN);
    expect(authResult).toEqual({ sent: true });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_LOGIN_OTP,
        idempotency_key: "ca-login_otp-acc-1-2026-06-01T12:15:00.000Z",
      })
    );

    const welcomeResult = await dispatchCustomerWelcomeEmail(client, {
      customerAccountId: "acc-1",
      email: "cliente@example.com",
      fullName: "Ana",
      origin: ORIGIN,
    });
    expect(welcomeResult).toEqual({ sent: true });
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail).toHaveBeenLastCalledWith(
      expect.objectContaining({
        template_key: SYSTEM_EMAIL_TEMPLATE_KEYS.AUTH_CUSTOMER_WELCOME,
        idempotency_key: "welcome:acc-1",
      })
    );
  });

  it("degrada limpiamente sin lanzar excepción ante 403 MODULE_DISABLED", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const moduleDisabledError = new IkedaApiError({
      status: 403,
      code: "MODULE_DISABLED",
      message: "Module notifications disabled",
    });
    const { client } = createMockClient(async () => {
      throw moduleDisabledError;
    });

    const delivery: IssuedCustomerAuthDelivery = {
      customer_account_id: "acc-2",
      email: "cliente@example.com",
      full_name: "Ana",
      code: "654321",
      purpose: "LOGIN_OTP",
      expires_at: "2026-06-01T12:15:00.000Z",
    };

    const authResult = await dispatchCustomerAuthEmail(client, delivery, ORIGIN);
    expect(authResult).toEqual({ sent: false, moduleDisabled: true });

    const welcomeResult = await dispatchCustomerWelcomeEmail(client, {
      customerAccountId: "acc-2",
      email: "cliente@example.com",
      fullName: null,
      origin: ORIGIN,
    });
    expect(welcomeResult).toEqual({ sent: false, moduleDisabled: true });

    warnSpy.mockRestore();
  });
});
