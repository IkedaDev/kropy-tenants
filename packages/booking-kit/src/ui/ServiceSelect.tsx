import React, { useEffect, useId, useRef, useState } from 'react';
import type { PublicActiveOffer } from '@ikedadev/sdk';
import type { BookingLabels, BookingServiceItem } from '../core/types.js';
import { formatMoneyAmount, getServiceCardOfferBadge } from '../core/offers.js';

export interface ServiceSelectProps {
  services: BookingServiceItem[];
  offers: readonly PublicActiveOffer[];
  offersEnabled: boolean;
  allowMultipleServices: boolean;
  now: Date;
  locale: string;
  selectedQuantities: Record<string, number>;
  labels: Pick<
    BookingLabels,
    | 'selectServicePlaceholder'
    | 'addAnotherServicePlaceholder'
    | 'happyHourLabel'
  >;
  onSelectService: (serviceId: string) => void;
  labelId?: string;
}

export const ServiceSelect: React.FC<ServiceSelectProps> = ({
  services,
  offers,
  offersEnabled,
  allowMultipleServices,
  now,
  locale,
  selectedQuantities,
  labels,
  onSelectService,
  labelId,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const listboxId = useId();

  const totalSelectedCount = Object.values(selectedQuantities).reduce(
    (sum, qty) => sum + qty,
    0,
  );

  const singleSelectedService = !allowMultipleServices
    ? services.find((svc) => (selectedQuantities[svc.id] ?? 0) > 0) ?? null
    : null;

  const singleSelectedBadge =
    singleSelectedService && offersEnabled
      ? getServiceCardOfferBadge(singleSelectedService, offers, now, locale)
      : null;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  const openMenu = () => {
    const selectedIdx = singleSelectedService
      ? services.findIndex((s) => s.id === singleSelectedService.id)
      : 0;
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
    setOpen(true);
  };

  const commitSelect = (serviceId: string) => {
    onSelectService(serviceId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (services.length === 0) return;

    if (!open) {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'Enter' ||
        e.key === ' '
      ) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % services.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(
          (prev) => (prev - 1 + services.length) % services.length,
        );
        break;
      case 'Home':
        e.preventDefault();
        setHighlightedIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setHighlightedIndex(services.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (services[highlightedIndex]) {
          commitSelect(services[highlightedIndex].id);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`bk-svc-select ${open ? 'is-open' : ''}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        className="bk-svc-select__trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        {!allowMultipleServices && singleSelectedService ? (
          <span className="bk-svc-select__value">
            <span className="bk-svc-select__value-main">
              <span className="bk-svc-select__name">
                {singleSelectedService.name}
              </span>
              <span className="bk-svc-select__duration">
                {singleSelectedService.duration}
              </span>
            </span>
            <span className="bk-svc-select__value-price bk-tabular">
              {singleSelectedBadge &&
              singleSelectedBadge.kind === 'automatic' ? (
                <>
                  <span className="bk-svc-select__price-old">
                    {formatMoneyAmount(
                      singleSelectedService.basePrice,
                      singleSelectedService.currency,
                      locale,
                    )}
                  </span>
                  <span className="bk-svc-select__price-final">
                    {formatMoneyAmount(
                      singleSelectedBadge.finalPrice,
                      singleSelectedService.currency,
                      locale,
                    )}
                  </span>
                </>
              ) : (
                <span className="bk-svc-select__price-final">
                  {formatMoneyAmount(
                    singleSelectedService.basePrice,
                    singleSelectedService.currency,
                    locale,
                  )}
                </span>
              )}
            </span>
          </span>
        ) : (
          <span className="bk-svc-select__trigger-copy">
            {allowMultipleServices && (
              <span className="bk-svc-select__plus" aria-hidden="true">
                +
              </span>
            )}
            <span className="bk-svc-select__placeholder">
              {allowMultipleServices && totalSelectedCount > 0
                ? labels.addAnotherServicePlaceholder
                : labels.selectServicePlaceholder}
            </span>
          </span>
        )}

        <svg
          className="bk-svc-select__chevron"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          className="bk-svc-select__list"
        >
          {services.map((service, idx) => {
            const qty = selectedQuantities[service.id] ?? 0;
            const isHighlighted = highlightedIndex === idx;
            const badge = offersEnabled
              ? getServiceCardOfferBadge(service, offers, now, locale)
              : null;

            return (
              <li
                key={service.id}
                role="option"
                aria-selected={qty > 0}
                data-option-index={idx}
                className={[
                  'bk-svc-select__option',
                  qty > 0 ? 'is-selected' : '',
                  isHighlighted ? 'is-highlighted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => commitSelect(service.id)}
              >
                <div className="bk-svc-select__option-top">
                  <span className="bk-svc-select__option-name">
                    {service.name}
                    <span className="bk-svc-select__option-dur">
                      {' '}
                      · {service.duration}
                    </span>
                  </span>

                  <span className="bk-svc-select__option-right">
                    <span className="bk-svc-select__option-price bk-tabular">
                      {badge && badge.kind === 'automatic' ? (
                        <>
                          <span className="bk-svc-select__price-old">
                            {formatMoneyAmount(
                              service.basePrice,
                              service.currency,
                              locale,
                            )}
                          </span>
                          <strong>
                            {formatMoneyAmount(
                              badge.finalPrice,
                              service.currency,
                              locale,
                            )}
                          </strong>
                        </>
                      ) : (
                        <strong>
                          {formatMoneyAmount(
                            service.basePrice,
                            service.currency,
                            locale,
                          )}
                        </strong>
                      )}
                    </span>

                    {allowMultipleServices && qty > 0 && (
                      <span
                        className="bk-svc-select__qty-pill"
                        aria-label={`${qty} seleccionado(s)`}
                      >
                        {qty}×
                      </span>
                    )}
                  </span>
                </div>

                {badge && (
                  <span
                    className={`bk-svc-select__option-badge bk-svc-select__option-badge--${badge.kind}`}
                  >
                    {badge.kind === 'happy_hour'
                      ? `${labels.happyHourLabel} · ${badge.scheduleLabel} · ${badge.discountLabel}`
                      : `${badge.offerName} · ${badge.discountLabel}`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
