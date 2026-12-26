import type { IkedaClient, IssuedCustomerAuthDelivery } from "@ikedadev/sdk";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapAnamiEmailLayout(
  siteName: string,
  heading: string,
  bodyHtml: string
): string {
  const safeSiteName = escapeHtml(siteName);
  const safeHeading = escapeHtml(heading);
  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background-color:#fffcfa;color:#4a403a;font-family:'Helvetica Neue',Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8d3cd;border-radius:18px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px 16px;border-bottom:1px solid #f5f0ee;">
          <p style="margin:0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#9c5642;">${safeSiteName}</p>
          <h1 style="margin:8px 0 0;font-size:24px;font-weight:400;color:#4a403a;">${safeHeading}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 32px 32px;font-size:15px;line-height:1.65;color:#4a403a;">
          ${bodyHtml}
          <p style="margin:24px 0 0;font-size:13px;color:#6b5f59;">
            Si no solicitaste este correo, puedes ignorarlo con tranquilidad.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function dispatchCustomerAuthEmail(
  client: IkedaClient,
  delivery: IssuedCustomerAuthDelivery,
  origin: string,
  siteName = "Anami Masoterapia"
): Promise<{ sent: boolean }> {
  const greetingName = delivery.full_name?.trim()
    ? `Hola ${escapeHtml(delivery.full_name.trim())},`
    : "Hola,";
  const safeCode = escapeHtml(delivery.code);

  let subject: string;
  let html: string;
  let text: string;

  if (delivery.purpose === "LOGIN_OTP") {
    subject = `Tu código de acceso — ${siteName}`;
    html = wrapAnamiEmailLayout(
      siteName,
      "Código de acceso a tu cuenta",
      `<p style="margin:0 0 16px;">${greetingName}</p>
      <p style="margin:0 0 16px;">Usa este código de 6 dígitos para ingresar a tu portal de clientes:</p>
      <div style="margin:20px 0;padding:16px 20px;background:#f9ebe7;border:1px solid #e8d3cd;border-radius:12px;text-align:center;font-size:30px;font-weight:600;letter-spacing:8px;color:#9c5642;">${safeCode}</div>
      <p style="margin:0;font-size:13px;color:#6b5f59;">Este código es de un solo uso y expira en pocos minutos.</p>`
    );
    text = `${siteName}\n\nTu código de acceso es: ${delivery.code}\n\nEste código es de un solo uso y expira en pocos minutos.`;
  } else if (delivery.purpose === "VERIFY_EMAIL") {
    subject = `Verifica tu correo — ${siteName}`;
    html = wrapAnamiEmailLayout(
      siteName,
      "Verifica tu correo electrónico",
      `<p style="margin:0 0 16px;">${greetingName}</p>
      <p style="margin:0 0 16px;">Ingresa el siguiente código de 6 dígitos para confirmar tu correo:</p>
      <div style="margin:20px 0;padding:16px 20px;background:#f9ebe7;border:1px solid #e8d3cd;border-radius:12px;text-align:center;font-size:30px;font-weight:600;letter-spacing:8px;color:#9c5642;">${safeCode}</div>`
    );
    text = `${siteName}\n\nTu código de verificación es: ${delivery.code}`;
  } else {
    const activationUrl = `${origin}/activar-cuenta?token=${encodeURIComponent(
      delivery.code
    )}&email=${encodeURIComponent(delivery.email)}`;
    const safeUrl = escapeHtml(activationUrl);

    subject = `Activa tu cuenta o define tu contraseña — ${siteName}`;
    html = wrapAnamiEmailLayout(
      siteName,
      "Define tu contraseña de acceso",
      `<p style="margin:0 0 16px;">${greetingName}</p>
      <p style="margin:0 0 20px;">Haz clic en el siguiente botón para activar tu cuenta o crear una nueva contraseña en tu portal de clientes:</p>
      <p style="margin:24px 0;text-align:center;">
        <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background:#9c5642;color:#ffffff;text-decoration:none;border-radius:50px;font-weight:500;">Activar mi cuenta</a>
      </p>
      <p style="margin:0;font-size:13px;color:#6b5f59;word-break:break-all;">Si el botón no funciona, copia y pega este enlace en tu navegador:<br />${safeUrl}</p>`
    );
    text = `${siteName}\n\nActiva tu cuenta o define tu contraseña en:\n${activationUrl}`;
  }

  try {
    await client.notifications.sendEmail({
      to: [delivery.email],
      subject,
      html,
      text,
      idempotency_key: `ca-${delivery.purpose.toLowerCase()}-${delivery.customer_account_id}-${delivery.expires_at}`,
      metadata: {
        source: "anami-customer-portal",
        purpose: delivery.purpose,
      },
    });
    return { sent: true };
  } catch (error) {
    console.warn("[customer-email] No se pudo despachar correo vía notifications-api:", {
      purpose: delivery.purpose,
      message: error instanceof Error ? error.message : String(error),
    });

    // Jamás exponer códigos en respuesta HTTP ni en logs de producción.
    if (import.meta.env.DEV) {
      console.info(
        `[customer-email][DEV FALLBACK] purpose=${delivery.purpose} email=${delivery.email} code=${delivery.code}`
      );
    }

    return { sent: false };
  }
}
