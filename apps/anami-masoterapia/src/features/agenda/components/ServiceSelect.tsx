import React, { useEffect, useId, useRef, useState } from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import type { AgendaServiceItem } from "../types";
import {
  formatClpAmount,
  getServiceCardOfferBadge,
} from "../utils/offers";

export interface ServiceSelectProps {
  services: AgendaServiceItem[];
  offers: PublicActiveOffer[];
  now: Date;
  selectedQuantities: Record<string, number>;
  onAddService: (serviceId: string) => void;
  labelId?: string;
}

export const ServiceSelect: React.FC<ServiceSelectProps> = ({
  services,
  offers,
  now,
  selectedQuantities,
  onAddService,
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
    0
  );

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

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  const openMenu = () => {
    setHighlightedIndex(0);
    setOpen(true);
  };

  const commitAdd = (serviceId: string) => {
    onAddService(serviceId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (services.length === 0) return;

    if (!open) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % services.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex(
          (prev) => (prev - 1 + services.length) % services.length
        );
        break;
      case "Home":
        e.preventDefault();
        setHighlightedIndex(0);
        break;
      case "End":
        e.preventDefault();
        setHighlightedIndex(services.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (services[highlightedIndex]) {
          commitAdd(services[highlightedIndex].id);
        }
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`an-svc-select ${open ? "is-open" : ""}`}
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
        className="an-svc-select__trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        <span className="an-svc-select__trigger-copy">
          <span className="an-svc-select__plus" aria-hidden="true">+</span>
          <span className="an-svc-select__placeholder">
            {totalSelectedCount > 0
              ? "Agregar otro servicio o repetir…"
              : "Selecciona un servicio…"}
          </span>
        </span>

        <svg
          className="an-svc-select__chevron"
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
          className="an-svc-select__list"
        >
          {services.map((service, idx) => {
            const qty = selectedQuantities[service.id] ?? 0;
            const isHighlighted = highlightedIndex === idx;
            const badge = getServiceCardOfferBadge(service, offers, now);

            return (
              <li
                key={service.id}
                role="option"
                aria-selected={qty > 0}
                data-option-index={idx}
                className={[
                  "an-svc-select__option",
                  qty > 0 ? "is-selected" : "",
                  isHighlighted ? "is-highlighted" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => commitAdd(service.id)}
              >
                <div className="an-svc-select__option-top">
                  <span className="an-svc-select__option-name">
                    {service.name}
                    <span className="an-svc-select__option-dur">
                      {" "}
                      · {service.duration}
                    </span>
                  </span>

                  <span className="an-svc-select__option-right">
                    <span className="an-svc-select__option-price an-tabular">
                      {badge && badge.kind === "automatic" ? (
                        <>
                          <span className="an-svc-select__price-old">
                            {formatClpAmount(
                              service.basePrice,
                              service.currency
                            )}
                          </span>
                          <strong>
                            {formatClpAmount(
                              badge.finalPrice,
                              service.currency
                            )}
                          </strong>
                        </>
                      ) : (
                        <strong>
                          {formatClpAmount(service.basePrice, service.currency)}
                        </strong>
                      )}
                    </span>

                    {qty > 0 && (
                      <span className="an-svc-select__qty-pill" aria-label={`${qty} seleccionado(s)`}>
                        {qty}×
                      </span>
                    )}
                  </span>
                </div>

                {badge && (
                  <span
                    className={`an-svc-select__option-badge an-svc-select__option-badge--${badge.kind}`}
                  >
                    {badge.kind === "happy_hour"
                      ? `Happy Hour · ${badge.scheduleLabel} · ${badge.discountLabel}`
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
