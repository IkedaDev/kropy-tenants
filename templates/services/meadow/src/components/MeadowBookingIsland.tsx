import React, { useMemo } from 'react';
import type { PublicActiveOffer } from '@ikedadev/sdk';
import {
  createDemoAvailabilitySource,
  createDemoOffersPreset,
  createHttpAvailabilitySource,
  createWhatsAppSubmitAdapter,
} from '@kropy/booking-kit/adapters';
import type {
  BookingLabels,
  BookingServiceItem,
} from '@kropy/booking-kit/headless';
import { BookingWidget } from '@kropy/booking-kit/ui';
import '@kropy/booking-kit/ui/styles.css';
import './meadow-booking-theme.css';

export interface MeadowBookingIslandProps {
  brandName: string;
  isDemoMode: boolean;
  calendarId?: string | null;
  timezone?: string;
  slotDurationMinutes?: number;
  whatsappNumber?: string;
  services: BookingServiceItem[];
  offers?: PublicActiveOffer[];
  offersEnabled: boolean;
}

export const MeadowBookingIsland: React.FC<MeadowBookingIslandProps> = ({
  brandName,
  isDemoMode,
  calendarId,
  timezone = 'America/Santiago',
  slotDurationMinutes = 30,
  whatsappNumber = '',
  services,
  offers = [],
  offersEnabled,
}) => {
  // Candado estricto Demo-Only:
  // Los presets demo SOLO se instancian cuando la plantilla compiló sin `IKEDA_API_KEY`.
  const demoPreset = useMemo(() => {
    if (!isDemoMode) return null;
    return createDemoOffersPreset({
      services,
      timezone,
      currency: services[0]?.currency ?? 'CLP',
      couponCode: 'DEMO',
      couponPercentBps: 1500,
    });
  }, [isDemoMode, services, timezone]);

  const availabilitySource = useMemo(() => {
    if (isDemoMode) {
      return createDemoAvailabilitySource({
        timezone,
        slotIntervalMinutes: slotDurationMinutes,
      });
    }

    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost';

    return createHttpAvailabilitySource({
      baseUrl: origin,
      endpointPath: '/api/booking/availability',
      defaultTimezone: timezone,
    });
  }, [isDemoMode, timezone, slotDurationMinutes]);

  const submitAdapter = useMemo(
    () =>
      createWhatsAppSubmitAdapter({
        phone: whatsappNumber,
        businessName: brandName,
        locale: 'es-CL',
        sessionPluralLabel: 'sesiones',
        generalMessage: `Hola, revisé la agenda en la web de ${brandName} y me gustaría consultar por una hora disponible.`,
      }),
    [whatsappNumber, brandName],
  );

  const labels = useMemo<Partial<BookingLabels>>(
    () => ({
      calendarEyebrow: `Agenda ${brandName}`,
      couponPlaceholder: isDemoMode ? 'Ej. DEMO' : 'Ej. BIENVENIDA15',
      generalContactLink: 'Escribir por WhatsApp',
      errorContactCta: 'Consultar por WhatsApp',
    }),
    [brandName, isDemoMode],
  );

  const effectiveOffers = isDemoMode ? (demoPreset?.offers ?? []) : offers;
  const effectiveOffersEnabled = isDemoMode ? true : offersEnabled;

  return (
    <BookingWidget
      className="mw-booking-theme"
      availabilitySource={availabilitySource}
      submitAdapter={submitAdapter}
      services={services}
      offers={effectiveOffers}
      offersQuoteUrl={
        !isDemoMode && effectiveOffersEnabled ? '/api/offers/quote' : undefined
      }
      quoteEvaluator={isDemoMode ? demoPreset?.quoteEvaluator : undefined}
      enableOffers={effectiveOffersEnabled}
      allowMultipleServices={true}
      calendarId={!isDemoMode && calendarId ? calendarId : undefined}
      defaultTimezone={timezone}
      locale="es-CL"
      currency={services[0]?.currency ?? 'CLP'}
      labels={labels}
    />
  );
};

export default MeadowBookingIsland;
