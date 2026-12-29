import React, { useEffect, useMemo, useState } from "react";

export interface PublicPortalConfigView {
  tenantName: string;
  allowSelfRegistration: boolean;
  passwordEnabled: boolean;
  otpEnabled: boolean;
  requireEmailVerification: boolean;
  oauthProviders: ("google" | "facebook")[];
}

export interface CustomerAuthIslandProps {
  mode: "login" | "activate" | "register";
  config: PublicPortalConfigView;
  whatsappHref: string;
  initialEmail?: string;
  initialToken?: string;
  initialVerifyStep?: boolean;
  initialVerifyCode?: string;
  initialNotice?: string;
  initialError?: string;
}

type LoginTab = "password" | "otp";

function normalizeCode(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

export default function CustomerAuthIsland({
  mode,
  config,
  whatsappHref,
  initialEmail = "",
  initialToken = "",
  initialVerifyStep = false,
  initialVerifyCode = "",
  initialNotice = "",
  initialError = "",
}: CustomerAuthIslandProps) {
  const defaultTab: LoginTab = config.passwordEnabled
    ? "password"
    : config.otpEnabled
      ? "otp"
      : "password";

  const [loginTab, setLoginTab] = useState<LoginTab>(defaultTab);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");

  // OTP en 2 pasos
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");
  const [otpCode, setOtpCode] = useState("");

  // Registro + verificación de correo por código de 6 dígitos
  const [verifyStep, setVerifyStep] = useState(Boolean(initialVerifyStep));
  const [verifyCode, setVerifyCode] = useState(normalizeCode(initialVerifyCode));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.has("code")) {
      currentUrl.searchParams.delete("code");
      const nextSearch = currentUrl.searchParams.toString();
      const nextUrl = `${currentUrl.pathname}${nextSearch ? `?${nextSearch}` : ""}${currentUrl.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, []);

  // Estado general
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [successMessage, setSuccessMessage] = useState(initialNotice);

  const hasActivationToken = Boolean(initialToken.trim());
  const canSwitchLoginMethod = config.passwordEnabled && config.otpEnabled;

  const oauthLabels = useMemo<Record<"google" | "facebook", string>>(
    () => ({
      google: "Continuar con Google",
      facebook: "Continuar con Facebook",
    }),
    []
  );

  async function handlePasswordLogin(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.code === "EMAIL_NOT_VERIFIED") {
          setVerifyStep(true);
        }
        setErrorMessage(data?.error || "No pudimos iniciar sesión.");
        return;
      }
      window.location.assign("/mi-cuenta");
    } catch {
      setErrorMessage("No pudimos conectar con el servidor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpRequest(e: React.SyntheticEvent) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "No pudimos enviar el código.");
        return;
      }
      setOtpStep("verify");
      setSuccessMessage(
        data?.message ||
          "Si tu correo tiene acceso habilitado, enviamos un código de 6 dígitos."
      );
    } catch {
      setErrorMessage("No pudimos conectar con el servidor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpVerify(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const cleanCode = normalizeCode(otpCode);
    if (cleanCode.length !== 6) {
      setErrorMessage("Ingresa el código numérico de 6 dígitos.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: cleanCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "El código no es válido o expiró.");
        return;
      }
      window.location.assign("/mi-cuenta");
    } catch {
      setErrorMessage("No pudimos verificar tu código. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuthStart(provider: "google" | "facebook") {
    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      const res = await fetch(`/api/customer-auth/oauth/${provider}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.authorizationUrl) {
        setErrorMessage(
          data?.error || "No pudimos iniciar el acceso con este proveedor."
        );
        return;
      }
      window.location.assign(data.authorizationUrl);
    } catch {
      setErrorMessage("No pudimos conectar con el proveedor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestActivationLink(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "No pudimos enviar el enlace.");
        return;
      }
      setSuccessMessage(
        data?.message ||
          "Si tu correo está registrado en Anami Masoterapia, te enviamos un enlace para activar tu cuenta."
      );
    } catch {
      setErrorMessage("No pudimos conectar con el servidor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteActivation(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (password.length < 8) {
      setErrorMessage("Tu contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          token: initialToken.trim(),
          newPassword: password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(
          data?.error || "No pudimos guardar tu contraseña. Solicita un nuevo enlace."
        );
        return;
      }
      setSuccessMessage(
        data?.message ||
          "Tu contraseña se guardó correctamente. Ya puedes iniciar sesión."
      );
      setPassword("");
      setConfirmPassword("");
    } catch {
      setErrorMessage("No pudimos conectar con el servidor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    if (password.length < 8) {
      setErrorMessage("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, fullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "No pudimos crear tu cuenta.");
        return;
      }

      if (data?.requiresEmailVerification) {
        setVerifyStep(true);
        setSuccessMessage(
          "Creamos tu cuenta. Ingresa el código de 6 dígitos que enviamos a tu correo para activarla."
        );
        return;
      }

      window.location.assign("/mi-cuenta");
    } catch {
      setErrorMessage("No pudimos conectar con el servidor. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmailCode(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const cleanCode = normalizeCode(verifyCode);
    if (cleanCode.length !== 6) {
      setErrorMessage("Ingresa el código numérico de 6 dígitos.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: cleanCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "El código no es válido o expiró.");
        return;
      }
      setSuccessMessage(
        data?.message ||
          "Tu correo fue verificado correctamente. Ya puedes iniciar sesión."
      );
      setVerifyStep(false);
      setVerifyCode("");
    } catch {
      setErrorMessage("No pudimos verificar tu correo. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendEmailVerification() {
    setErrorMessage("");
    setSuccessMessage("");
    if (!email.trim()) {
      setErrorMessage("Ingresa tu correo para reenviar el código.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/customer-auth/verify-email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data?.error || "No pudimos reenviar el código.");
        return;
      }
      setSuccessMessage(
        data?.message ||
          "Si tu correo está pendiente de verificación, enviamos un nuevo código de 6 dígitos."
      );
    } catch {
      setErrorMessage("No pudimos reenviar el código. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  // --- MODO REGISTRO DESHABILITADO (INVITACIÓN / COLABORADORAS) ---
  if (mode === "register" && !config.allowSelfRegistration) {
    return (
      <div className="an-portal__card an-portal__stack">
        <div className="an-alert an-alert--info">
          El acceso al portal de clientes de <strong>{config.tenantName}</strong>{" "}
          es habilitado directamente por nuestro equipo cuando agendas o inicias
          tu proceso de atención.
        </div>
        <p className="an-portal__note">
          Si ya eres clienta y es tu primera vez ingresando, puedes activar tu
          contraseña o solicitar tu acceso por WhatsApp.
        </p>
        <div className="an-portal__actions">
          <a href="/activar-cuenta" className="an-button">
            Activar mi cuenta
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="an-button an-button--outline-success"
          >
            Solicitar acceso por WhatsApp
          </a>
        </div>
        <p className="an-portal__note">
          ¿Ya tienes acceso?{" "}
          <a href="/ingresar" className="an-portal__inline-link">
            Ir a iniciar sesión
          </a>
        </p>
      </div>
    );
  }

  // --- MODO ACTIVAR CUENTA / DEFINIR CONTRASEÑA (DUAL) ---
  if (mode === "activate") {
    return (
      <div className="an-portal__card an-portal__stack">
        {errorMessage && (
          <div className="an-alert an-alert--error" role="alert">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="an-alert an-alert--success" role="status">
            {successMessage}
          </div>
        )}

        {hasActivationToken ? (
          <form className="an-portal__stack" onSubmit={handleCompleteActivation}>
            <div className="an-field">
              <label htmlFor="activate-email" className="an-field__label">
                Correo electrónico
              </label>
              <input
                id="activate-email"
                type="email"
                required
                autoComplete="email"
                className="an-field__input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cl"
              />
            </div>

            <div className="an-field">
              <label htmlFor="activate-password" className="an-field__label">
                Nueva contraseña
              </label>
              <input
                id="activate-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className="an-field__input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </div>

            <div className="an-field">
              <label htmlFor="activate-confirm" className="an-field__label">
                Confirmar contraseña
              </label>
              <input
                id="activate-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className="an-field__input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite tu contraseña"
              />
            </div>

            <button
              type="submit"
              className="an-button an-button--full"
              disabled={loading}
            >
              {loading ? "Guardando contraseña..." : "Guardar contraseña"}
            </button>

            <div className="an-portal__row">
              <a href="/ingresar" className="an-portal__inline-link">
                Ir a iniciar sesión
              </a>
              <a href="/activar-cuenta" className="an-portal__inline-link">
                Solicitar un nuevo enlace
              </a>
            </div>
          </form>
        ) : (
          <form
            className="an-portal__stack"
            onSubmit={handleRequestActivationLink}
          >
            <div className="an-field">
              <label htmlFor="forgot-email" className="an-field__label">
                Correo electrónico registrado
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                className="an-field__input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cl"
              />
              <p className="an-field__hint">
                Te enviaremos un enlace seguro para crear o restablecer tu
                contraseña de acceso.
              </p>
            </div>

            <button
              type="submit"
              className="an-button an-button--full"
              disabled={loading}
            >
              {loading ? "Enviando enlace..." : "Enviar enlace de activación"}
            </button>

            <div className="an-portal__row">
              <a href="/ingresar" className="an-portal__inline-link">
                Volver a iniciar sesión
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="an-portal__inline-link"
              >
                ¿Necesitas ayuda? Escríbenos por WhatsApp
              </a>
            </div>
          </form>
        )}
      </div>
    );
  }

  // --- MODO REGISTRO HABILITADO (FUTURO allow_self_registration: true) ---
  if (mode === "register") {
    return (
      <div className="an-portal__card an-portal__stack">
        {errorMessage && (
          <div className="an-alert an-alert--error" role="alert">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="an-alert an-alert--success" role="status">
            {successMessage}
          </div>
        )}

        {verifyStep ? (
          <form className="an-portal__stack" onSubmit={handleVerifyEmailCode}>
            <div className="an-field">
              <label htmlFor="verify-code" className="an-field__label">
                Código de verificación (6 dígitos)
              </label>
              <input
                id="verify-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                className="an-field__input an-field__input--otp"
                value={verifyCode}
                onChange={(e) => setVerifyCode(normalizeCode(e.target.value))}
                onPaste={(e) => {
                  e.preventDefault();
                  setVerifyCode(
                    normalizeCode(e.clipboardData.getData("text"))
                  );
                }}
                placeholder="000000"
              />
              <p className="an-field__hint">
                Enviado a <strong>{email}</strong>
              </p>
            </div>

            <button
              type="submit"
              className="an-button an-button--full"
              disabled={loading || verifyCode.length !== 6}
            >
              {loading ? "Verificando..." : "Verificar correo"}
            </button>

            <div className="an-portal__row">
              <button
                type="button"
                className="an-portal__inline-link"
                onClick={handleResendEmailVerification}
                disabled={loading}
              >
                Reenviar código
              </button>
              <a href="/ingresar" className="an-portal__inline-link">
                Ir a iniciar sesión
              </a>
            </div>
          </form>
        ) : (
          <form className="an-portal__stack" onSubmit={handleRegister}>
            <div className="an-field">
              <label htmlFor="register-name" className="an-field__label">
                Nombre completo
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                className="an-field__input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre y apellido"
              />
            </div>

            <div className="an-field">
              <label htmlFor="register-email" className="an-field__label">
                Correo electrónico
              </label>
              <input
                id="register-email"
                type="email"
                required
                autoComplete="email"
                className="an-field__input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cl"
              />
            </div>

            <div className="an-field">
              <label htmlFor="register-password" className="an-field__label">
                Contraseña
              </label>
              <input
                id="register-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className="an-field__input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </div>

            <button
              type="submit"
              className="an-button an-button--full"
              disabled={loading}
            >
              {loading ? "Creando cuenta..." : "Crear mi cuenta"}
            </button>

            <p className="an-portal__note">
              ¿Ya tienes cuenta?{" "}
              <a href="/ingresar" className="an-portal__inline-link">
                Iniciar sesión
              </a>
            </p>
          </form>
        )}
      </div>
    );
  }

  // --- MODO INGRESAR (/ingresar) ---
  return (
    <div className="an-portal__card an-portal__stack">
      {errorMessage && (
        <div className="an-alert an-alert--error" role="alert">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div className="an-alert an-alert--success" role="status">
          {successMessage}
        </div>
      )}

      {verifyStep ? (
        <form className="an-portal__stack" onSubmit={handleVerifyEmailCode}>
          {!initialEmail && (
            <div className="an-field">
              <label htmlFor="login-verify-email" className="an-field__label">
                Correo electrónico
              </label>
              <input
                id="login-verify-email"
                type="email"
                required
                autoComplete="email"
                className="an-field__input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.cl"
              />
            </div>
          )}
          <div className="an-field">
            <label htmlFor="login-verify-code" className="an-field__label">
              Código de verificación (6 dígitos)
            </label>
            <input
              id="login-verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              className="an-field__input an-field__input--otp"
              value={verifyCode}
              onChange={(e) => setVerifyCode(normalizeCode(e.target.value))}
              onPaste={(e) => {
                e.preventDefault();
                setVerifyCode(normalizeCode(e.clipboardData.getData("text")));
              }}
              placeholder="000000"
            />
            {email.trim() && (
              <p className="an-field__hint">
                Verificando correo <strong>{email.trim()}</strong>
              </p>
            )}
          </div>
          <button
            type="submit"
            className="an-button an-button--full"
            disabled={loading || verifyCode.length !== 6}
          >
            {loading ? "Verificando..." : "Confirmar código"}
          </button>
          <div className="an-portal__row">
            <button
              type="button"
              className="an-portal__inline-link"
              onClick={handleResendEmailVerification}
              disabled={loading}
            >
              Reenviar código
            </button>
            <button
              type="button"
              className="an-portal__inline-link"
              onClick={() => setVerifyStep(false)}
            >
              Volver
            </button>
          </div>
        </form>
      ) : (
        <>
          {canSwitchLoginMethod && (
            <div
              className="an-portal-tabs an-portal-tabs--segmented"
              role="tablist"
              aria-label="Método de acceso"
            >
              <button
                type="button"
                role="tab"
                aria-selected={loginTab === "password"}
                className={`an-portal-tabs__segment ${loginTab === "password" ? "is-active" : ""}`}
                onClick={() => {
                  setLoginTab("password");
                  setErrorMessage("");
                }}
              >
                Con contraseña
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginTab === "otp"}
                className={`an-portal-tabs__segment ${loginTab === "otp" ? "is-active" : ""}`}
                onClick={() => {
                  setLoginTab("otp");
                  setErrorMessage("");
                }}
              >
                Código al correo
              </button>
            </div>
          )}

          {config.passwordEnabled && loginTab === "password" && (
            <form className="an-portal__stack" onSubmit={handlePasswordLogin}>
              <div className="an-field">
                <label htmlFor="login-email" className="an-field__label">
                  Correo electrónico
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="an-field__input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.cl"
                />
              </div>

              <div className="an-field">
                <label htmlFor="login-password" className="an-field__label">
                  Contraseña
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="an-field__input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tu contraseña"
                />
              </div>

              <button
                type="submit"
                className="an-button an-button--full"
                disabled={loading}
              >
                {loading ? "Ingresando..." : "Ingresar a mi cuenta"}
              </button>

              <div className="an-portal__row">
                <a href="/activar-cuenta" className="an-portal__inline-link">
                  ¿Primera vez o olvidaste tu contraseña?
                </a>
                {config.allowSelfRegistration && (
                  <a href="/registro" className="an-portal__inline-link">
                    Crear cuenta
                  </a>
                )}
              </div>
            </form>
          )}

          {config.otpEnabled && loginTab === "otp" && (
            <form
              className="an-portal__stack"
              onSubmit={otpStep === "request" ? handleOtpRequest : handleOtpVerify}
            >
              <div className="an-field">
                <label htmlFor="otp-email" className="an-field__label">
                  Correo electrónico
                </label>
                <input
                  id="otp-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="an-field__input"
                  value={email}
                  disabled={otpStep === "verify"}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.cl"
                />
              </div>

              {otpStep === "verify" && (
                <div className="an-field">
                  <label htmlFor="otp-code" className="an-field__label">
                    Código de 6 dígitos
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    className="an-field__input an-field__input--otp"
                    value={otpCode}
                    onChange={(e) => setOtpCode(normalizeCode(e.target.value))}
                    onPaste={(e) => {
                      e.preventDefault();
                      setOtpCode(normalizeCode(e.clipboardData.getData("text")));
                    }}
                    placeholder="000000"
                  />
                </div>
              )}

              <button
                type="submit"
                className="an-button an-button--full"
                disabled={
                  loading || (otpStep === "verify" && otpCode.length !== 6)
                }
              >
                {loading
                  ? "Procesando..."
                  : otpStep === "request"
                    ? "Enviar código de acceso"
                    : "Validar código e ingresar"}
              </button>

              {otpStep === "verify" && (
                <div className="an-portal__row">
                  <button
                    type="button"
                    className="an-portal__inline-link"
                    onClick={() => {
                      setOtpStep("request");
                      setOtpCode("");
                    }}
                  >
                    Usar otro correo
                  </button>
                  <button
                    type="button"
                    className="an-portal__inline-link"
                    onClick={handleOtpRequest}
                    disabled={loading}
                  >
                    Reenviar código
                  </button>
                </div>
              )}
            </form>
          )}

          {config.oauthProviders.length > 0 && (
            <>
              <div className="an-portal__divider">o continúa con</div>
              <div className="an-oauth-list">
                {config.oauthProviders.map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    className="an-oauth-btn"
                    disabled={loading}
                    onClick={() => handleOAuthStart(provider)}
                  >
                    {oauthLabels[provider]}
                  </button>
                ))}
              </div>
            </>
          )}

          {!config.allowSelfRegistration && (
            <p className="an-portal__note" style={{ marginTop: "1rem" }}>
              ¿Nuestro equipo creó tu ficha y aún no tienes contraseña?{" "}
              <a href="/activar-cuenta" className="an-portal__inline-link">
                Activa tu cuenta aquí
              </a>
              .
            </p>
          )}
        </>
      )}
    </div>
  );
}
