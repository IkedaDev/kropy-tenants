import React, { useMemo, useState } from "react";
import type {
  SafeCustomerBooking,
  SafeCustomerInvoice,
  SafeCustomerProfile,
  SafeCustomerSubscription,
} from "../../lib/customer-session";

export interface CustomerAccountIslandProps {
  initialProfile: SafeCustomerProfile;
  bookingsEnabled: boolean;
  bookings: SafeCustomerBooking[];
  billingEnabled: boolean;
  invoices: SafeCustomerInvoice[];
  subscriptions: SafeCustomerSubscription[];
  whatsappHref: string;
  siteName: string;
}

type AccountTab = "bookings" | "invoices" | "subscriptions" | "profile";

function formatClp(amount: number, currency = "CLP"): string {
  const code = (currency || "CLP").toUpperCase();
  const isZeroDecimal = ["CLP", "JPY", "KRW", "PYG", "VND"].includes(code);
  try {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: code,
      maximumFractionDigits: isZeroDecimal ? 0 : 2,
      minimumFractionDigits: isZeroDecimal ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toLocaleString("es-CL")} ${code}`;
  }
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return iso;
  return date.toLocaleString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return iso;
  return date.toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function bookingStatusMeta(status: SafeCustomerBooking["status"]): {
  label: string;
  tone: string;
} {
  switch (status) {
    case "SCHEDULED":
      return { label: "Confirmada", tone: "success" };
    case "PENDING":
      return { label: "Pendiente", tone: "warning" };
    case "IN_PROGRESS":
      return { label: "En curso", tone: "success" };
    case "COMPLETED":
      return { label: "Realizada", tone: "neutral" };
    case "CANCELLED":
      return { label: "Cancelada", tone: "danger" };
    case "NO_SHOW":
      return { label: "Inasistencia", tone: "danger" };
    default:
      return { label: status, tone: "neutral" };
  }
}

function invoiceStatusMeta(status: SafeCustomerInvoice["status"]): {
  label: string;
  tone: string;
} {
  switch (status) {
    case "PAID":
      return { label: "Pagado", tone: "success" };
    case "PARTIALLY_PAID":
      return { label: "Abono registrado", tone: "warning" };
    case "OPEN":
      return { label: "Saldo pendiente", tone: "warning" };
    case "VOID":
      return { label: "Anulado", tone: "neutral" };
    case "REFUNDED":
    case "PARTIALLY_REFUNDED":
      return { label: "Reembolsado", tone: "neutral" };
    default:
      return { label: status, tone: "neutral" };
  }
}

function subscriptionStatusMeta(status: SafeCustomerSubscription["status"]): {
  label: string;
  tone: string;
} {
  switch (status) {
    case "ACTIVE":
      return { label: "Activa", tone: "success" };
    case "TRIALING":
      return { label: "En prueba", tone: "success" };
    case "PAST_DUE":
      return { label: "Pago pendiente", tone: "warning" };
    case "PAUSED":
      return { label: "Pausada", tone: "neutral" };
    case "CANCELED":
    case "EXPIRED":
      return { label: "Finalizada", tone: "neutral" };
    default:
      return { label: status, tone: "neutral" };
  }
}

export default function CustomerAccountIsland({
  initialProfile,
  bookingsEnabled,
  bookings,
  billingEnabled,
  invoices,
  subscriptions,
  whatsappHref,
  siteName,
}: CustomerAccountIslandProps) {
  const availableTabs = useMemo<{ id: AccountTab; label: string; count?: number }[]>(
    () => {
      const tabs: { id: AccountTab; label: string; count?: number }[] = [];
      if (bookingsEnabled) {
        tabs.push({ id: "bookings", label: "Mis citas", count: bookings.length });
      }
      if (billingEnabled) {
        tabs.push({
          id: "invoices",
          label: "Pagos y comprobantes",
          count: invoices.length,
        });
        if (subscriptions.length > 0) {
          tabs.push({
            id: "subscriptions",
            label: "Membresías",
            count: subscriptions.length,
          });
        }
      }
      tabs.push({ id: "profile", label: "Mi perfil" });
      return tabs;
    },
    [bookingsEnabled, billingEnabled, bookings.length, invoices.length, subscriptions.length]
  );

  const [activeTab, setActiveTab] = useState<AccountTab>(
    availableTabs[0]?.id ?? "profile"
  );
  const [profile, setProfile] = useState<SafeCustomerProfile>(initialProfile);
  const [fullNameInput, setFullNameInput] = useState(initialProfile.fullName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string>("");
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSaveProfile(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileFeedback(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullNameInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.customer) {
        setProfileFeedback({
          type: "error",
          text: data?.error || "No pudimos actualizar tus datos.",
        });
        return;
      }
      setProfile(data.customer);
      setFullNameInput(data.customer.fullName || "");
      setProfileFeedback({
        type: "success",
        text: "Guardamos tu nombre correctamente.",
      });
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Error de conexión al guardar tu perfil.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePayInvoice(invoiceId: string) {
    setCheckoutError("");
    setPayingInvoiceId(invoiceId);
    try {
      const res = await fetch(
        `/api/account/invoices/${encodeURIComponent(invoiceId)}/checkout`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.checkoutUrl) {
        setCheckoutError(
          data?.error ||
            "No pudimos iniciar el pago en línea. Puedes coordinarlo con Anami por WhatsApp."
        );
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setCheckoutError("Error de conexión al iniciar el pago en línea.");
    } finally {
      setPayingInvoiceId(null);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/customer-auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/ingresar");
    }
  }

  const greetingName = profile.fullName || profile.email.split("@")[0];

  return (
    <div className="an-portal__stack">
      <header className="an-portal__header an-portal__header--left">
        <div>
          <span className="an-portal__eyebrow">Espacio personal</span>
          <h1 className="an-portal__title">Hola, {greetingName}</h1>
          <p className="an-portal__lead">
            Revisa tu historial en {siteName}, tus comprobantes de atención y
            los datos de tu cuenta.
          </p>
        </div>

        <div className="an-portal__actions">
          <a href="/agenda" className="an-button an-button--sm">
            Agendar sesión
          </a>
          <button
            type="button"
            className="an-button an-button--outline an-button--sm"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? "Cerrando..." : "Cerrar sesión"}
          </button>
        </div>
      </header>

      <nav className="an-portal-tabs" aria-label="Secciones de mi cuenta">
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`an-portal-tabs__pill ${activeTab === tab.id ? "is-active" : ""}`}
            aria-pressed={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setCheckoutError("");
            }}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span aria-hidden="true">({tab.count})</span>
            )}
          </button>
        ))}
      </nav>

      {/* --- TAB: MIS CITAS --- */}
      {activeTab === "bookings" && bookingsEnabled && (
        <section aria-label="Mis citas">
          {bookings.length === 0 ? (
            <div className="an-portal-empty">
              <h2 className="an-portal-empty__title">
                Aún no registramos citas en tu portal
              </h2>
              <p className="an-portal-empty__text">
                Cuando agendes tu próxima sesión de masoterapia, podrás ver aquí
                la fecha, horario y detalle de tus atenciones.
              </p>
              <a href="/agenda" className="an-button">
                Ver horarios disponibles
              </a>
            </div>
          ) : (
            <div className="an-account-grid">
              {bookings.map((booking) => {
                const status = bookingStatusMeta(booking.status);
                const mainService =
                  booking.items[0]?.name || "Sesión de masoterapia";
                return (
                  <article key={booking.id} className="an-account-item">
                    <div className="an-account-item__top">
                      <div>
                        <span className="an-account-item__code">
                          {booking.bookingCode}
                        </span>
                        <h2 className="an-account-item__title">{mainService}</h2>
                      </div>
                      <span className={`an-badge an-badge--${status.tone}`}>
                        {status.label}
                      </span>
                    </div>

                    <p className="an-account-item__meta">
                      {formatDateTime(booking.startsAt)}
                      {booking.totalDurationMinutes > 0 && (
                        <> · {booking.totalDurationMinutes} min</>
                      )}
                    </p>

                    {booking.items.length > 1 && (
                      <p className="an-account-item__meta">
                        Incluye: {booking.items.map((i) => i.name).join(", ")}
                      </p>
                    )}

                    <div className="an-account-item__footer">
                      <span className="an-account-item__amount">
                        {formatClp(booking.totalPrice, booking.currency)}
                      </span>
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="an-portal__inline-link"
                      >
                        Consultar por WhatsApp
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* --- TAB: PAGOS Y COMPROBANTES --- */}
      {activeTab === "invoices" && billingEnabled && (
        <section className="an-portal__stack" aria-label="Pagos y comprobantes">
          {checkoutError && (
            <div className="an-alert an-alert--error" role="alert">
              {checkoutError}
            </div>
          )}

          {invoices.length === 0 ? (
            <div className="an-portal-empty">
              <h2 className="an-portal-empty__title">
                No tienes comprobantes registrados aún
              </h2>
              <p className="an-portal-empty__text">
                Aquí aparecerán tus comprobantes de atención, historial de
                abonos y saldos pendientes cuando correspondan.
              </p>
            </div>
          ) : (
            <div className="an-account-grid">
              {invoices.map((invoice) => {
                const status = invoiceStatusMeta(invoice.status);
                const firstDesc =
                  invoice.items[0]?.description || "Atención de bienestar";
                return (
                  <article key={invoice.id} className="an-account-item">
                    <div className="an-account-item__top">
                      <div>
                        <span className="an-account-item__code">
                          Comprobante {invoice.invoiceNumber}
                        </span>
                        <h2 className="an-account-item__title">{firstDesc}</h2>
                      </div>
                      <span className={`an-badge an-badge--${status.tone}`}>
                        {status.label}
                      </span>
                    </div>

                    <p className="an-account-item__meta">
                      Emitido el {formatDateOnly(invoice.createdAt)}
                      {invoice.amountDue > 0 && (
                        <>
                          {" "}
                          · Saldo pendiente:{" "}
                          <strong>
                            {formatClp(invoice.amountDue, invoice.currency)}
                          </strong>
                        </>
                      )}
                    </p>

                    <div className="an-account-item__footer">
                      <span className="an-account-item__amount">
                        {formatClp(invoice.totalAmount, invoice.currency)}
                      </span>

                      <div className="an-portal__actions">
                        <a
                          href={`/mi-cuenta/comprobante/${encodeURIComponent(invoice.id)}`}
                          className="an-button an-button--outline an-button--sm"
                        >
                          Ver comprobante
                        </a>
                        {invoice.canPayOnline && (
                          <button
                            type="button"
                            className="an-button an-button--sm"
                            disabled={payingInvoiceId === invoice.id}
                            onClick={() => handlePayInvoice(invoice.id)}
                          >
                            {payingInvoiceId === invoice.id
                              ? "Abriendo pago..."
                              : "Pagar saldo"}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* --- TAB: MEMBRESÍAS --- */}
      {activeTab === "subscriptions" && billingEnabled && (
        <section aria-label="Membresías">
          {subscriptions.length === 0 ? (
            <div className="an-portal-empty">
              <h2 className="an-portal-empty__title">
                Sin membresías activas
              </h2>
              <p className="an-portal-empty__text">
                Si contratas un plan o membresía periódica en {siteName}, podrás
                seguir su vigencia desde esta sección.
              </p>
            </div>
          ) : (
            <div className="an-account-grid">
              {subscriptions.map((sub) => {
                const status = subscriptionStatusMeta(sub.status);
                return (
                  <article key={sub.id} className="an-account-item">
                    <div className="an-account-item__top">
                      <div>
                        <span className="an-account-item__code">
                          {sub.subscriptionCode}
                        </span>
                        <h2 className="an-account-item__title">
                          {sub.planName}
                        </h2>
                      </div>
                      <span className={`an-badge an-badge--${status.tone}`}>
                        {status.label}
                      </span>
                    </div>

                    <p className="an-account-item__meta">
                      Período actual: {formatDateOnly(sub.currentPeriodStart)}{" "}
                      al {formatDateOnly(sub.currentPeriodEnd)}
                    </p>

                    <div className="an-account-item__footer">
                      <span className="an-account-item__amount">
                        {formatClp(sub.amount, sub.currency)}
                      </span>
                      {sub.cancelAtPeriodEnd && (
                        <span className="an-badge an-badge--neutral">
                          Finaliza al cierre del período
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* --- TAB: MI PERFIL --- */}
      {activeTab === "profile" && (
        <section className="an-portal__card an-portal__stack" aria-label="Mi perfil">
          {profileFeedback && (
            <div
              className={`an-alert an-alert--${profileFeedback.type}`}
              role={profileFeedback.type === "error" ? "alert" : "status"}
            >
              {profileFeedback.text}
            </div>
          )}

          <form className="an-portal__stack" onSubmit={handleSaveProfile}>
            <div className="an-field">
              <label htmlFor="profile-email" className="an-field__label">
                Correo electrónico
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email}
                disabled
                className="an-field__input"
              />
            </div>

            <div className="an-field">
              <label htmlFor="profile-name" className="an-field__label">
                Nombre completo
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                className="an-field__input"
                placeholder="Tu nombre y apellido"
              />
            </div>

            <div>
              <button
                type="submit"
                className="an-button"
                disabled={savingProfile}
              >
                {savingProfile ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>

          <div className="an-portal__divider">Métodos de acceso vinculados</div>

          <div className="an-portal__actions">
            {profile.hasPassword && (
              <span className="an-badge an-badge--neutral">Contraseña</span>
            )}
            {profile.emailVerified && (
              <span className="an-badge an-badge--success">
                Correo verificado
              </span>
            )}
            {profile.providers.map((provider) => (
              <span key={provider} className="an-badge an-badge--neutral">
                {provider === "google"
                  ? "Google"
                  : provider === "facebook"
                    ? "Facebook"
                    : provider}
              </span>
            ))}
          </div>

          <p className="an-portal__note">
            ¿Deseas cambiar tu contraseña?{" "}
            <a href="/activar-cuenta" className="an-portal__inline-link">
              Solicitar enlace de cambio de contraseña
            </a>
            .
          </p>
        </section>
      )}
    </div>
  );
}
