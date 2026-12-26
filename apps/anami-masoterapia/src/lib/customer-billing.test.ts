import { describe, expect, it } from "vitest";
import {
  assertInvoiceOwnership,
  computeInvoiceTaxBreakdown,
  isForbiddenManualProvider,
  normalizeSixDigitCode,
  resolveReusableCheckoutUrl,
} from "./customer-billing";
import { escapeHtml } from "./customer-email";
import { isAllowedOAuthProvider, isValidSameOriginRequest } from "./customer-runtime";

describe("customer-billing helpers", () => {
  it("calcula desglose Neto / IVA / Total cuando tax_total viene informado", () => {
    const result = computeInvoiceTaxBreakdown({
      subtotal: 42017,
      discount_total: 0,
      tax_total: 7983,
      total_amount: 50000,
      amount_paid: 20000,
      amount_refunded: 0,
      items: [
        {
          id: "i1",
          tenant_id: "t1",
          invoice_id: "inv1",
          source_item_id: null,
          source_variant_id: null,
          applied_offer_id: null,
          description_snapshot: "Masaje de relajación",
          sku_snapshot: null,
          quantity: 1,
          unit_price_snapshot: 50000,
          discount_amount_snapshot: 0,
          tax_rate_bps: 1900,
          tax_included: true,
          line_subtotal: 42017,
          line_tax: 7983,
          line_total: 50000,
          metadata: {},
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    expect(result.netAmount).toBe(42017);
    expect(result.taxAmount).toBe(7983);
    expect(result.totalAmount).toBe(50000);
    expect(result.amountDue).toBe(30000);
    expect(result.taxIncluded).toBe(true);
    expect(result.taxRatePercentLabel).toBe("19%");
  });

  it("extrae IVA incluido desde tax_rate_bps cuando tax_total es 0", () => {
    const result = computeInvoiceTaxBreakdown({
      subtotal: 11900,
      discount_total: 0,
      tax_total: 0,
      total_amount: 11900,
      amount_paid: 11900,
      amount_refunded: 0,
      items: [
        {
          id: "i2",
          tenant_id: "t1",
          invoice_id: "inv2",
          source_item_id: null,
          source_variant_id: null,
          applied_offer_id: null,
          description_snapshot: "Sesión express",
          sku_snapshot: null,
          quantity: 1,
          unit_price_snapshot: 11900,
          discount_amount_snapshot: 0,
          tax_rate_bps: 1900,
          tax_included: true,
          line_subtotal: 10000,
          line_tax: 1900,
          line_total: 11900,
          metadata: {},
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    expect(result.netAmount).toBe(10000);
    expect(result.taxAmount).toBe(1900);
    expect(result.amountDue).toBe(0);
  });

  it("valida pertenencia Anti-IDOR de comprobantes estrictamente", () => {
    expect(assertInvoiceOwnership({ client_id: "cli-1" }, "cli-1")).toBe(true);
    expect(assertInvoiceOwnership({ client_id: "cli-1" }, "cli-2")).toBe(false);
    expect(assertInvoiceOwnership({ client_id: null }, "cli-1")).toBe(false);
    expect(assertInvoiceOwnership({ client_id: "cli-1" }, null)).toBe(false);
  });

  it("reutiliza checkout_url solo si es https:// y coincide con amountDue", () => {
    expect(
      resolveReusableCheckoutUrl(
        {
          metadata: {
            checkout_url: "https://www.mercadopago.cl/checkout/v1/redirect?pref_id=123",
            checkout_amount: 25000,
          },
        },
        25000
      )
    ).toBe("https://www.mercadopago.cl/checkout/v1/redirect?pref_id=123");

    // Rechaza monto distinto
    expect(
      resolveReusableCheckoutUrl(
        {
          metadata: {
            checkout_url: "https://www.mercadopago.cl/checkout/v1/redirect?pref_id=123",
            checkout_amount: 20000,
          },
        },
        25000
      )
    ).toBeNull();

    // Rechaza http:// y javascript:
    expect(
      resolveReusableCheckoutUrl(
        {
          metadata: {
            checkout_url: "http://insecure.example.com/pay",
            checkout_amount: 25000,
          },
        },
        25000
      )
    ).toBeNull();

    expect(
      resolveReusableCheckoutUrl(
        {
          metadata: {
            checkout_url: "javascript:alert(1)",
            checkout_amount: 25000,
          },
        },
        25000
      )
    ).toBeNull();
  });

  it("prohíbe proveedor MANUAL y normaliza códigos de 6 dígitos", () => {
    expect(isForbiddenManualProvider("MANUAL")).toBe(true);
    expect(isForbiddenManualProvider("manual")).toBe(true);
    expect(isForbiddenManualProvider("MERCADOPAGO")).toBe(false);
    expect(normalizeSixDigitCode("12-34 5678")).toBe("123456");
    expect(normalizeSixDigitCode("ab9c0d1")).toBe("901");
  });
});

describe("seguridad portal B2C (escapeHtml, CSRF y OAuth allowlist)", () => {
  it("escapa HTML para evitar inyección en correos", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'ok'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;ok&#39;"
    );
  });

  it("valida allowlist estricta de proveedores OAuth", () => {
    expect(isAllowedOAuthProvider("google")).toBe(true);
    expect(isAllowedOAuthProvider("facebook")).toBe(true);
    expect(isAllowedOAuthProvider("github")).toBe(false);
    expect(isAllowedOAuthProvider("../admin")).toBe(false);
  });

  it("bloquea solicitudes mutadoras cross-origin (CSRF)", () => {
    const targetUrl = new URL("https://temucomasajes.cl/api/customer-auth/login");

    const validReq = new Request(targetUrl, {
      method: "POST",
      headers: { Origin: "https://temucomasajes.cl" },
    });
    expect(isValidSameOriginRequest(validReq, targetUrl)).toBe(true);

    const evilReq = new Request(targetUrl, {
      method: "POST",
      headers: { Origin: "https://evil.example.com" },
    });
    expect(isValidSameOriginRequest(evilReq, targetUrl)).toBe(false);

    const missingHeadersReq = new Request(targetUrl, { method: "POST" });
    expect(isValidSameOriginRequest(missingHeadersReq, targetUrl)).toBe(false);
  });
});
