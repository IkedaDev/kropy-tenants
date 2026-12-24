import React, { useMemo } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import {
  createHttpAvailabilitySource,
  createWhatsAppSubmitAdapter,
} from "@kropy/booking-kit/adapters";
import type { BookingLabels, BookingServiceItem } from "@kropy/booking-kit/headless";
import { BookingWidget } from "@kropy/booking-kit/ui";
import "@kropy/booking-kit/ui/styles.css";
import "./anami-booking-theme.css";

const FALLBACK_ANAMI_WHATSAPP_PHONE = "56963564897";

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
  const apiBaseUrl = (
    import.meta.env.PUBLIC_API_URL || "http://localhost:3000/v1"
  ).replace(/\/+$/, "");

  const availabilitySource = useMemo(
    () =>
      createHttpAvailabilitySource({
        baseUrl: apiBaseUrl,
        endpointPath: "/appointments/public-schedule",
        defaultTimezone: "America/Santiago",
      }),
    [apiBaseUrl]
  );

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
      defaultTimezone="America/Santiago"
      locale="es-CL"
      currency="CLP"
      labels={labels}
    />
  );
};

export default AnamiBookingIsland;
