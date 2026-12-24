import React, { useId } from 'react';
import {
  useBookingFlow,
  type UseBookingFlowOptions,
} from '../hooks/useBookingFlow.js';
import {
  formatMoneyAmount,
  getServiceCardOfferBadge,
} from '../core/offers.js';
import {
  BookingErrorState,
  BookingLoadingSkeleton,
} from './BookingStates.js';
import { ServiceSelect } from './ServiceSelect.js';

export interface BookingWidgetProps extends UseBookingFlowOptions {
  /** Muestra el campo opcional de notas/detalle del cliente. Default: `true`. */
  showNotes?: boolean;
  /** Muestra el enlace de contacto directo debajo del CTA principal si el adaptador provee `getGeneralContactHref`. Default: `true`. */
  showGeneralContact?: boolean;
  /** Clase CSS adicional para aplicar overrides de tema (`--bk-*`). */
  className?: string;
}

export const BookingWidget: React.FC<BookingWidgetProps> = ({
  showNotes = true,
  showGeneralContact = true,
  className,
  ...flowOptions
}) => {
  const flow = useBookingFlow(flowOptions);
  const {
    now,
    locale,
    labels,
    calendars,
    selectedCalendarId,
    hasNoPublicCalendars,
    allowMultipleServices,
    maxQuantityPerService,
    offersEnabled,
    couponEnabled,
    headerRangeLabel,
    canGoPrev,
    isCurrentWeek,
    loading,
    error,
    submitError,
    submitting,
    model,
    activeDay,
    activeDaySlots,
    selectedLines,
    selectedQuantities,
    totalSessionsCount,
    totalDurationMinutes,
    selectedSlot,
    customer,
    couponOpen,
    couponInput,
    couponState,
    couponResetNotice,
    hasHappyHourForSelection,
    pricingSummary,
    canSubmit,
    submitHref,
    generalContactHref,
  } = flow;

  const services = flowOptions.services ?? [];
  const offers = flowOptions.offers ?? [];

  const uid = useId();
  const headingId = `${uid}-quick-booking-heading`;
  const serviceLabelId = `${uid}-service-select-label`;
  const nameInputId = `${uid}-customer-name`;
  const notesInputId = `${uid}-customer-notes`;
  const couponInputId = `${uid}-coupon-input`;

  const singleServiceBadge =
    !allowMultipleServices && offersEnabled && selectedLines[0]
      ? getServiceCardOfferBadge(selectedLines[0].service, offers, now, locale)
      : null;

  const handleCouponSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    void flow.applyCoupon();
  };

  return (
    <div className={['bk-root', 'bk-layout', className].filter(Boolean).join(' ')}>
      {/* COLUMNA IZQUIERDA: Calendario */}
      <section className="bk-cal-card" aria-label={labels.calendarAriaLabel}>
        <header className="bk-cal-card__header">
          <div className="bk-cal-card__heading">
            <span className="bk-cal-card__eyebrow">{labels.calendarEyebrow}</span>
            <h2 className="bk-cal-card__range">{headerRangeLabel}</h2>
          </div>

          <div
            className="bk-cal-card__nav"
            role="group"
            aria-label={labels.weekNavAriaLabel}
          >
            <button
              type="button"
              className="bk-cal-nav-btn"
              onClick={flow.goPrevWeek}
              disabled={!canGoPrev || loading}
            >
              {labels.prevWeek}
            </button>
            <button
              type="button"
              className={`bk-cal-nav-btn ${isCurrentWeek ? 'is-current' : ''}`}
              onClick={flow.goToday}
              disabled={loading}
            >
              {labels.today}
            </button>
            <button
              type="button"
              className="bk-cal-nav-btn"
              onClick={flow.goNextWeek}
              disabled={loading}
            >
              {labels.nextWeek}
            </button>
          </div>
        </header>

        <div className="bk-cal-card__divider" aria-hidden="true" />

        {calendars.length >= 2 && (
          <div className="bk-cal-selector-wrap">
            <span className="bk-cal-selector__label">
              {labels.calendarSelectorLabel}
            </span>
            <div
              className="bk-cal-selector"
              role="radiogroup"
              aria-label={labels.calendarSelectorAriaLabel}
            >
              {calendars.map((cal) => {
                const isSelected = selectedCalendarId === cal.id;
                return (
                  <button
                    key={cal.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`bk-cal-selector__btn ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => flow.selectCalendar(cal.id)}
                  >
                    {cal.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hasNoPublicCalendars && (
          <div className="bk-cal-empty-day" role="status">
            <p>{labels.noCalendarsMessage}</p>
            {generalContactHref && (
              <a
                href={generalContactHref}
                target="_blank"
                rel="noopener noreferrer"
                className="bk-cal-nav-btn"
              >
                {labels.generalContactLink}
              </a>
            )}
          </div>
        )}

        {!hasNoPublicCalendars && loading && (
          <BookingLoadingSkeleton ariaLabel={labels.loadingAriaLabel} />
        )}

        {!hasNoPublicCalendars && !loading && error && (
          <BookingErrorState
            message={error}
            labels={labels}
            generalContactHref={generalContactHref}
            onRetry={flow.retry}
          />
        )}

        {!hasNoPublicCalendars && !loading && !error && model && (
          <>
            {/* Franja de 7 días */}
            <div
              className="bk-cal-days"
              role="tablist"
              aria-label={labels.daysTablistAriaLabel}
            >
              {model.days.map((day) => {
                const isSelected = activeDay?.dateKey === day.dateKey;
                const noSlots = day.availableCount === 0;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`bk-cal-day ${isSelected ? 'is-selected' : ''} ${noSlots ? 'is-empty' : ''}`}
                    onClick={() => flow.selectDay(day.dateKey)}
                  >
                    <span className="bk-cal-day__weekday">{day.shortName}</span>
                    <span className="bk-cal-day__num">{day.dayNumber}</span>
                    <span className="bk-cal-day__meta">
                      {day.availableCount > 0
                        ? `${day.availableCount} ${labels.slotsAvailableShort}`
                        : labels.noSlotsShort}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Grilla de horarios disponibles del día seleccionado */}
            {activeDay && activeDaySlots.length > 0 ? (
              <div
                className="bk-cal-slots"
                role="radiogroup"
                aria-label={`Horarios para ${activeDay.fullDateLabel}`}
              >
                {activeDaySlots.map((slot) => {
                  const isSelected = selectedSlot?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!slot.available}
                      className={[
                        'bk-cal-slot',
                        slot.available ? 'is-available' : 'is-busy',
                        isSelected ? 'is-selected' : '',
                        slot.isHappyHour ? 'is-happy-hour' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => flow.selectSlot(activeDay, slot)}
                      title={
                        slot.isHappyHour
                          ? `${slot.startLabel} hrs · ${labels.happyHourLabel}`
                          : `Seleccionar ${slot.startLabel} hrs`
                      }
                    >
                      <span className="bk-cal-slot__time">{slot.startLabel}</span>
                      {slot.isHappyHour && slot.available && (
                        <span
                          className="bk-cal-slot__dot"
                          aria-label={labels.happyHourLabel}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="bk-cal-empty-day" role="status">
                <p>
                  {activeDay?.isClosedDay
                    ? labels.closedDayMessage
                    : labels.emptyDayMessage}
                </p>
                {!model.hasAnyAvailableSlot && (
                  <button
                    type="button"
                    className="bk-cal-nav-btn"
                    onClick={flow.goNextWeek}
                  >
                    {labels.viewNextWeek}
                  </button>
                )}
              </div>
            )}

            <footer className="bk-cal-card__footer">
              <span>
                {labels.realtimeFooterPrefix} <strong>{model.timezone}</strong>
              </span>
              {hasHappyHourForSelection && (
                <span className="bk-cal-card__hh-hint">
                  <span className="bk-cal-slot__dot" aria-hidden="true" />
                  {labels.happyHourActive}
                </span>
              )}
            </footer>
          </>
        )}
      </section>

      {/* COLUMNA DERECHA: Reserva rápida */}
      <aside className="bk-form-card" aria-labelledby={headingId}>
        <header className="bk-form-card__header">
          <span className="bk-form-card__eyebrow">{labels.formEyebrow}</span>
          <h2 id={headingId} className="bk-form-card__title">
            {labels.formTitle}
          </h2>
        </header>

        <div className="bk-form-card__fields">
          {services.length > 0 && (
            <div className="bk-field">
              <div className="bk-field__label-row">
                <span id={serviceLabelId} className="bk-field__label">
                  {labels.servicesLabel}
                </span>
                {allowMultipleServices && totalSessionsCount > 0 && (
                  <span className="bk-field__meta">
                    {totalSessionsCount}{' '}
                    {totalSessionsCount === 1
                      ? labels.sessionSingular
                      : labels.sessionPlural}{' '}
                    · {totalDurationMinutes} min
                  </span>
                )}
              </div>

              <ServiceSelect
                services={services}
                offers={offers}
                offersEnabled={offersEnabled}
                allowMultipleServices={allowMultipleServices}
                now={now}
                locale={locale}
                selectedQuantities={selectedQuantities}
                labels={labels}
                onSelectService={flow.addService}
                labelId={serviceLabelId}
              />

              {!allowMultipleServices && singleServiceBadge && (
                <span
                  className={`bk-svc-select__option-badge bk-svc-select__option-badge--${singleServiceBadge.kind}`}
                >
                  {singleServiceBadge.kind === 'happy_hour'
                    ? `${labels.happyHourLabel} · ${singleServiceBadge.scheduleLabel} · ${singleServiceBadge.discountLabel}`
                    : `${singleServiceBadge.offerName} · ${singleServiceBadge.discountLabel}`}
                </span>
              )}

              {allowMultipleServices && selectedLines.length > 0 && (
                <ul
                  className="bk-selected-services"
                  aria-label={labels.selectedServicesAriaLabel}
                >
                  {selectedLines.map(({ service, quantity }) => {
                    const badge = offersEnabled
                      ? getServiceCardOfferBadge(service, offers, now, locale)
                      : null;
                    const unitFinal =
                      badge && badge.kind === 'automatic'
                        ? badge.finalPrice
                        : service.basePrice;
                    const lineBase = service.basePrice * quantity;
                    const lineFinal = unitFinal * quantity;

                    return (
                      <li key={service.id} className="bk-selected-svc">
                        <div className="bk-selected-svc__info">
                          <span className="bk-selected-svc__name">
                            {service.name}
                          </span>
                          <span className="bk-selected-svc__sub bk-tabular">
                            {service.duration} ·{' '}
                            {badge && badge.kind === 'automatic' ? (
                              <>
                                <span className="bk-svc-select__price-old">
                                  {formatMoneyAmount(
                                    lineBase,
                                    service.currency,
                                    locale,
                                  )}
                                </span>{' '}
                                <strong>
                                  {formatMoneyAmount(
                                    lineFinal,
                                    service.currency,
                                    locale,
                                  )}
                                </strong>
                              </>
                            ) : (
                              <strong>
                                {formatMoneyAmount(
                                  lineFinal,
                                  service.currency,
                                  locale,
                                )}
                              </strong>
                            )}
                          </span>
                          {badge && (
                            <span
                              className={`bk-svc-select__option-badge bk-svc-select__option-badge--${badge.kind}`}
                            >
                              {badge.kind === 'happy_hour'
                                ? `${labels.happyHourLabel} · ${badge.scheduleLabel} · ${badge.discountLabel}`
                                : `${badge.offerName} · ${badge.discountLabel}`}
                            </span>
                          )}
                        </div>

                        <div className="bk-selected-svc__controls">
                          <div
                            className="bk-qty-stepper"
                            aria-label={`Cantidad de ${service.name}`}
                          >
                            <button
                              type="button"
                              className="bk-qty-stepper__btn"
                              aria-label={`Disminuir ${service.name}`}
                              onClick={() => flow.changeQuantity(service.id, -1)}
                            >
                              −
                            </button>
                            <span className="bk-qty-stepper__val bk-tabular">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              className="bk-qty-stepper__btn"
                              aria-label={`Aumentar ${service.name}`}
                              disabled={quantity >= maxQuantityPerService}
                              onClick={() => flow.changeQuantity(service.id, 1)}
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="bk-selected-svc__remove"
                            aria-label={`Quitar ${service.name}`}
                            onClick={() => flow.removeService(service.id)}
                          >
                            ×
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="bk-field">
            <label htmlFor={nameInputId} className="bk-field__label">
              {labels.customerNameLabel}
            </label>
            <input
              id={nameInputId}
              type="text"
              className="bk-field__control"
              value={customer.name}
              onChange={(e) => flow.setCustomerField('name', e.target.value)}
              placeholder={labels.customerNamePlaceholder}
              maxLength={80}
              autoComplete="name"
            />
          </div>

          {showNotes && (
            <div className="bk-field">
              <label htmlFor={notesInputId} className="bk-field__label">
                {labels.customerNotesLabel}
              </label>
              <input
                id={notesInputId}
                type="text"
                className="bk-field__control"
                value={customer.notes ?? ''}
                onChange={(e) => flow.setCustomerField('notes', e.target.value)}
                placeholder={labels.customerNotesPlaceholder}
                maxLength={160}
              />
            </div>
          )}

          {/* Cupón opcional (solo cuando offersQuoteUrl + enableOffers están activos) */}
          {couponEnabled && selectedLines.length > 0 && (
            <div className="bk-coupon-mini">
              {!couponOpen && couponState.status !== 'applied' ? (
                <button
                  type="button"
                  className="bk-coupon-mini__toggle"
                  onClick={() => flow.setCouponOpen(true)}
                >
                  {labels.couponToggle}
                </button>
              ) : (
                <form
                  className="bk-coupon-mini__form"
                  onSubmit={handleCouponSubmit}
                >
                  <label htmlFor={couponInputId} className="bk-field__label">
                    {labels.couponLabel}
                  </label>
                  <div className="bk-coupon-mini__row">
                    <input
                      id={couponInputId}
                      type="text"
                      className="bk-field__control"
                      value={couponInput}
                      onChange={(e) => flow.setCouponInput(e.target.value)}
                      placeholder={labels.couponPlaceholder}
                      maxLength={40}
                      autoComplete="off"
                      disabled={couponState.status === 'loading'}
                    />
                    <button
                      type="submit"
                      className="bk-coupon-mini__btn"
                      disabled={
                        couponState.status === 'loading' || !couponInput.trim()
                      }
                    >
                      {couponState.status === 'loading'
                        ? '…'
                        : labels.couponApply}
                    </button>
                  </div>

                  {couponState.status === 'applied' && couponState.code && (
                    <div
                      className="bk-coupon-mini__msg bk-coupon-mini__msg--ok"
                      role="status"
                    >
                      <span>
                        {labels.couponAppliedPrefix}{' '}
                        <strong>{couponState.code}</strong>{' '}
                        {labels.couponAppliedSuffix}
                      </span>
                      <button
                        type="button"
                        className="bk-coupon-mini__remove"
                        onClick={flow.removeCoupon}
                      >
                        {labels.couponRemove}
                      </button>
                    </div>
                  )}

                  {couponState.status === 'rejected' && couponState.message && (
                    <p
                      className="bk-coupon-mini__msg bk-coupon-mini__msg--err"
                      role="alert"
                    >
                      {couponState.message}
                    </p>
                  )}

                  {couponState.status === 'fallback' && couponState.message && (
                    <div
                      className="bk-coupon-mini__msg bk-coupon-mini__msg--info"
                      role="status"
                    >
                      <span>{couponState.message}</span>
                      <button
                        type="button"
                        className="bk-coupon-mini__remove"
                        onClick={flow.removeCoupon}
                      >
                        {labels.couponRemove}
                      </button>
                    </div>
                  )}
                </form>
              )}

              {couponResetNotice && (
                <p
                  className="bk-coupon-mini__msg bk-coupon-mini__msg--info"
                  role="status"
                >
                  {couponResetNotice}
                </p>
              )}
            </div>
          )}

          {/* Caja de estado / resumen */}
          <div
            className={`bk-selection-box ${canSubmit ? 'is-ready' : ''}`}
            role="status"
          >
            {canSubmit && selectedSlot ? (
              <>
                <div className="bk-selection-box__top">
                  <div className="bk-selection-box__slot">
                    <span className="bk-selection-box__label">
                      {labels.selectedSlotLabel}
                    </span>
                    <strong>
                      {selectedSlot.fullDateLabel} · {selectedSlot.startLabel} hrs
                    </strong>
                  </div>
                  {pricingSummary && (
                    <div className="bk-selection-box__price bk-tabular">
                      {pricingSummary.discountAmount > 0 ? (
                        <>
                          <span className="bk-selection-box__old">
                            {formatMoneyAmount(
                              pricingSummary.basePrice,
                              pricingSummary.currency,
                              locale,
                            )}
                          </span>
                          <strong>
                            {formatMoneyAmount(
                              pricingSummary.finalPrice,
                              pricingSummary.currency,
                              locale,
                            )}
                          </strong>
                        </>
                      ) : (
                        <strong>
                          {formatMoneyAmount(
                            pricingSummary.finalPrice,
                            pricingSummary.currency,
                            locale,
                          )}
                        </strong>
                      )}
                    </div>
                  )}
                </div>

                {pricingSummary &&
                  pricingSummary.discountAmount > 0 &&
                  pricingSummary.benefitLabel && (
                    <div
                      className={`bk-selection-box__benefit ${pricingSummary.isHappyHour ? 'is-happy' : ''}`}
                    >
                      <span>{pricingSummary.benefitLabel}</span>
                      <strong className="bk-tabular">
                        −
                        {formatMoneyAmount(
                          pricingSummary.discountAmount,
                          pricingSummary.currency,
                          locale,
                        )}
                      </strong>
                    </div>
                  )}
              </>
            ) : (
              <p className="bk-selection-box__placeholder">
                {services.length > 0 && selectedLines.length === 0
                  ? labels.placeholderNeedServiceAndSlot
                  : labels.placeholderNeedSlot}
              </p>
            )}
          </div>

          {submitError && (
            <p className="bk-submit-error" role="alert">
              {submitError}
            </p>
          )}

          {canSubmit && submitHref ? (
            <a
              href={submitHref}
              target="_blank"
              rel="noopener noreferrer"
              className="bk-submit-btn is-ready"
            >
              {labels.submitCta}
            </a>
          ) : (
            <button
              type="button"
              className={`bk-submit-btn ${canSubmit && !submitting ? 'is-ready' : ''}`}
              disabled={!canSubmit || submitting}
              aria-disabled={!canSubmit || submitting}
              onClick={() => void flow.submit()}
            >
              {submitting ? labels.submittingCta : labels.submitCta}
            </button>
          )}

          {showGeneralContact && generalContactHref && (
            <p className="bk-form-card__alt">
              {labels.generalContactPrompt}{' '}
              <a
                href={generalContactHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {labels.generalContactLink}
              </a>
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};

export default BookingWidget;
