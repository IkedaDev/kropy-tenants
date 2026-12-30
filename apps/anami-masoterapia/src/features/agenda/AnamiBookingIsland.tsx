import React, { useEffect, useMemo, useState } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import {
  AvailabilityFetchError,
  createHttpAvailabilitySource,
  createWhatsAppSubmitAdapter,
} from "@kropy/booking-kit/adapters";
import type {
  AvailabilitySource,
  BookingCustomerInput,
  BookingLabels,
  BookingServiceItem,
} from "@kropy/booking-kit/headless";
import { BookingWidget } from "@kropy/booking-kit/ui";
import "@kropy/booking-kit/ui/styles.css";
import "./anami-booking-theme.css";

const FALLBACK_ANAMI_WHATSAPP_PHONE = "56963564897";

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]"
  );
}

function isLoopbackUrl(rawUrl: string): boolean {
  try {
    return isLoopbackHost(new URL(rawUrl).hostname);
  } catch {
    return false;
  }
}

export interface AnamiBookingIslandProps {
  siteName?: string;
  whatsappPhone?: string;
  services?: BookingServiceItem[];
  offers?: PublicActiveOffer[];
}

export const AnamiBookingIsland: React.FC<AnamiBookingIslandProps> = ({
  siteName = "Anami Masoterapia",
  whatsappPhone,
  services = [],
  offers = [],
}) => {
  const configuredApiBaseUrl = (import.meta.env.PUBLIC_API_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  const [sessionCustomer, setSessionCustomer] = useState<
    Partial<BookingCustomerInput> | undefined
  >(undefined);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSessionCustomer() {
      try {
        const response = await fetch("/api/account/profile", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as {
          authenticated?: boolean;
          customer?: { fullName?: string | null; email?: string | null } | null;
        };
        if (!data?.authenticated || !data.customer) return;

        const fullName = data.customer.fullName?.trim() ?? "";
        const email = data.customer.email?.trim() ?? "";
        if (fullName || email) {
          setSessionCustomer({
            ...(fullName ? { name: fullName } : {}),
            ...(email ? { email } : {}),
          });
        }
      } catch {
        // Silencioso: si no hay sesión o no hay runtime SSR (ej. preview estático), la agenda sigue normal.
      }
    }

    void loadSessionCustomer();
    return () => controller.abort();
  }, []);

  const availabilitySource = useMemo<AvailabilitySource>(() => {
    const httpSource = createHttpAvailabilitySource({
      baseUrl: configuredApiBaseUrl,
      endpointPath: "/appointments/public-schedule",
      defaultTimezone: "America/Santiago",
    });

    return {
      ...httpSource,
      async fetchWeek(query) {
        if (
          configuredApiBaseUrl &&
          typeof window !== "undefined" &&
          isLoopbackUrl(configuredApiBaseUrl) &&
          !isLoopbackHost(window.location.hostname)
        ) {
          throw new AvailabilityFetchError(
            "unconfigured",
            "El servicio de disponibilidad no está disponible en este entorno."
          );
        }
        return httpSource.fetchWeek(query);
      },
    };
  }, [configuredApiBaseUrl]);

  const submitAdapter = useMemo(
    () =>
      createWhatsAppSubmitAdapter({
        phone: whatsappPhone?.trim() || FALLBACK_ANAMI_WHATSAPP_PHONE,
        businessName: "Anami",
        locale: "es-CL",
        sessionPluralLabel: "sesiones",
        generalMessage:
          "Hola, revisé la agenda en la web de Anami Masoterapia y me gustaría consultar por una hora disponible.",
      }),
    [whatsappPhone]
  );

  const labels = useMemo<Partial<BookingLabels>>(
    () => ({
      calendarEyebrow: `Agenda ${siteName}`,
      customerNamePlaceholder: "Ej. Camila Rojas",
      customerNotesPlaceholder: "Ej. Sede Temuco, molestia en espalda alta",
      couponNetworkFallback:
        "No fue posible validar el código en línea. Lo incluiremos en tu mensaje de WhatsApp.",
      generalContactLink: "Escribir por WhatsApp",
      errorContactCta: "Consultar por WhatsApp",
    }),
    [siteName]
  );

  return (
    <BookingWidget
      className="an-booking-theme"
      availabilitySource={availabilitySource}
      submitAdapter={submitAdapter}
      services={services}
      offers={offers}
      offersQuoteUrl="/api/offers/quote"
      enableOffers={true}
      allowMultipleServices={true}
      autoSelectFirstService={false}
      initialCustomer={sessionCustomer}
      defaultTimezone="America/Santiago"
      locale="es-CL"
      currency="CLP"
      labels={labels}
    />
  );
};

export default AnamiBookingIsland;
