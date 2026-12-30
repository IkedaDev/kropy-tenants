import React, { useEffect, useMemo, useState } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import {
  createHttpAvailabilitySource,
  createWhatsAppSubmitAdapter,
} from "@kropy/booking-kit/adapters";
import type {
  AvailabilitySource,
  BookingCalendarOption,
  BookingCustomerInput,
  BookingLabels,
  BookingServiceItem,
  BookingWhatsAppMode,
} from "@kropy/booking-kit/headless";
import { BookingWidget } from "@kropy/booking-kit/ui";
import "@kropy/booking-kit/ui/styles.css";
import "./anami-booking-theme.css";

const FALLBACK_ANAMI_WHATSAPP_PHONE = "56963564897";

export interface AnamiBookingIslandProps {
  siteName?: string;
  whatsappPhone?: string;
  whatsappMode?: BookingWhatsAppMode;
  timezone?: string;
  calendars?: BookingCalendarOption[];
  services?: BookingServiceItem[];
  offers?: PublicActiveOffer[];
}

export const AnamiBookingIsland: React.FC<AnamiBookingIslandProps> = ({
  siteName = "Anami Masoterapia",
  whatsappPhone,
  whatsappMode = "GENERAL",
  timezone = "America/Santiago",
  calendars,
  services = [],
  offers = [],
}) => {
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
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://localhost";

    return createHttpAvailabilitySource({
      baseUrl: origin,
      endpointPath: "/api/booking/availability",
      defaultTimezone: timezone,
    });
  }, [timezone]);

  const submitAdapter = useMemo(
    () =>
      createWhatsAppSubmitAdapter({
        phone: whatsappPhone?.trim() || FALLBACK_ANAMI_WHATSAPP_PHONE,
        whatsappMode,
        businessName: "Anami",
        locale: "es-CL",
        sessionPluralLabel: "sesiones",
        generalMessage:
          "Hola, revisé la agenda en la web de Anami Masoterapia y me gustaría consultar por una hora disponible.",
      }),
    [whatsappPhone, whatsappMode]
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
      calendars={calendars && calendars.length > 0 ? calendars : undefined}
      whatsappMode={whatsappMode}
      services={services}
      offers={offers}
      offersQuoteUrl="/api/offers/quote"
      enableOffers={true}
      allowMultipleServices={true}
      autoSelectFirstService={false}
      initialCustomer={sessionCustomer}
      defaultTimezone={timezone}
      locale="es-CL"
      currency="CLP"
      labels={labels}
    />
  );
};

export default AnamiBookingIsland;
