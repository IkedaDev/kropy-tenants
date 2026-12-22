import React from "react";
import { buildGeneralWhatsappUrl } from "../utils/whatsapp";

export const AgendaLoadingSkeleton: React.FC = () => {
  return (
    <div
      className="an-agenda__skeleton"
      role="status"
      aria-live="polite"
      aria-label="Cargando disponibilidad de la semana"
    >
      <div className="an-agenda__skeleton-head">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div key={idx} className="an-agenda__skeleton-day" />
        ))}
      </div>
      <div className="an-agenda__skeleton-body">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div key={idx} className="an-agenda__skeleton-row" />
        ))}
      </div>
    </div>
  );
};

interface AgendaErrorStateProps {
  message: string;
  whatsappPhone?: string;
  onRetry: () => void;
}

export const AgendaErrorState: React.FC<AgendaErrorStateProps> = ({
  message,
  whatsappPhone,
  onRetry,
}) => {
  return (
    <div className="an-agenda__state-card an-agenda__state-card--error" role="alert">
      <h3 className="an-agenda__state-title">
        No pudimos cargar la disponibilidad
      </h3>
      <p className="an-agenda__state-text">{message}</p>
      <div className="an-agenda__state-actions">
        <button
          type="button"
          className="an-agenda__state-btn"
          onClick={onRetry}
        >
          Reintentar
        </button>
        <a
          href={buildGeneralWhatsappUrl(whatsappPhone)}
          target="_blank"
          rel="noopener noreferrer"
          className="an-agenda__state-btn an-agenda__state-btn--secondary"
        >
          Consultar por WhatsApp
        </a>
      </div>
    </div>
  );
};

interface AgendaEmptyBannerProps {
  allDaysClosed: boolean;
  whatsappPhone?: string;
  onNextWeek: () => void;
}

export const AgendaEmptyBanner: React.FC<AgendaEmptyBannerProps> = ({
  allDaysClosed,
  whatsappPhone,
  onNextWeek,
}) => {
  return (
    <div className="an-agenda__empty-banner" role="status">
      <div className="an-agenda__empty-copy">
        <strong>
          {allDaysClosed
            ? "Esta semana no tiene horarios de atención abiertos."
            : "No quedan cupos disponibles para esta semana."}
        </strong>
        <span>
          Puedes revisar la semana siguiente o escribirnos directamente por WhatsApp para lista de espera.
        </span>
      </div>
      <div className="an-agenda__state-actions">
        <button
          type="button"
          className="an-agenda__state-btn an-agenda__state-btn--secondary"
          onClick={onNextWeek}
        >
          Ver próxima semana
        </button>
        <a
          href={buildGeneralWhatsappUrl(whatsappPhone)}
          target="_blank"
          rel="noopener noreferrer"
          className="an-agenda__state-btn"
        >
          Consultar por WhatsApp
        </a>
      </div>
    </div>
  );
};
