import React from 'react';
import type { BookingLabels } from '../core/types.js';

export interface BookingLoadingSkeletonProps {
  ariaLabel: string;
}

export const BookingLoadingSkeleton: React.FC<BookingLoadingSkeletonProps> = ({
  ariaLabel,
}) => {
  return (
    <div
      className="bk-skeleton"
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
    >
      <div className="bk-skeleton__head">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div key={idx} className="bk-skeleton__day" />
        ))}
      </div>
      <div className="bk-skeleton__body">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div key={idx} className="bk-skeleton__row" />
        ))}
      </div>
    </div>
  );
};

export interface BookingErrorStateProps {
  message: string;
  labels: Pick<BookingLabels, 'errorTitle' | 'errorRetry' | 'errorContactCta'>;
  generalContactHref?: string | null;
  onRetry: () => void;
}

export const BookingErrorState: React.FC<BookingErrorStateProps> = ({
  message,
  labels,
  generalContactHref,
  onRetry,
}) => {
  return (
    <div className="bk-state-card bk-state-card--error" role="alert">
      <h3 className="bk-state-card__title">{labels.errorTitle}</h3>
      <p className="bk-state-card__text">{message}</p>
      <div className="bk-state-card__actions">
        <button
          type="button"
          className="bk-state-card__btn"
          onClick={onRetry}
        >
          {labels.errorRetry}
        </button>
        {generalContactHref && (
          <a
            href={generalContactHref}
            target="_blank"
            rel="noopener noreferrer"
            className="bk-state-card__btn bk-state-card__btn--secondary"
          >
            {labels.errorContactCta}
          </a>
        )}
      </div>
    </div>
  );
};
