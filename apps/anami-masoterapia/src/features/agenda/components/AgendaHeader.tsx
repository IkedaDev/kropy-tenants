import React from "react";
import { buildGeneralWhatsappUrl } from "../utils/whatsapp";

interface AgendaHeaderProps {
  rangeLabel: string;
  canGoPrev: boolean;
  isCurrentWeek: boolean;
  loading: boolean;
  hasHappyHourLegend?: boolean;
  whatsappPhone?: string;
  onPrevWeek: () => void;
  onToday: () => void;
  onNextWeek: () => void;
}

export const AgendaHeader: React.FC<AgendaHeaderProps> = ({
  rangeLabel,
  canGoPrev,
  isCurrentWeek,
  loading,
  hasHappyHourLegend = false,
  whatsappPhone,
  onPrevWeek,
  onToday,
  onNextWeek,
}) => {
  return (
    <div className="an-agenda__header">
      <div className="an-agenda__header-top">
        <div className="an-agenda__range-group">
          <h3 className="an-agenda__range-title">{rangeLabel}</h3>
          <span className="an-agenda__hint">
            Toca un bloque disponible para seleccionarlo en tu resumen
          </span>
        </div>

        <div className="an-agenda__controls" role="group" aria-label="Navegación de semanas">
          <button
            type="button"
            className="an-agenda__nav-btn"
            onClick={onPrevWeek}
            disabled={!canGoPrev || loading}
            aria-label="Semana anterior"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12.5 15L7.5 10L12.5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Anterior</span>
          </button>

          <button
            type="button"
            className={`an-agenda__nav-btn an-agenda__nav-btn--today ${
              isCurrentWeek ? "is-active" : ""
            }`}
            onClick={onToday}
            disabled={isCurrentWeek || loading}
          >
            Hoy
          </button>

          <button
            type="button"
            className="an-agenda__nav-btn"
            onClick={onNextWeek}
            disabled={loading}
            aria-label="Semana siguiente"
          >
            <span>Siguiente</span>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M7.5 15L12.5 10L7.5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="an-agenda__header-meta">
        <ul className="an-agenda__legend" aria-label="Leyenda de disponibilidad">
          <li className="an-agenda__legend-item">
            <span className="an-agenda__legend-swatch an-agenda__legend-swatch--available" />
            <span>Disponible</span>
          </li>
          {hasHappyHourLegend && (
            <li className="an-agenda__legend-item">
              <span className="an-agenda__legend-swatch an-agenda__legend-swatch--happy" />
              <span>Happy Hour</span>
            </li>
          )}
          <li className="an-agenda__legend-item">
            <span className="an-agenda__legend-swatch an-agenda__legend-swatch--busy" />
            <span>Reservado</span>
          </li>
          <li className="an-agenda__legend-item">
            <span className="an-agenda__legend-swatch an-agenda__legend-swatch--closed" />
            <span>No disponible</span>
          </li>
        </ul>

        <a
          href={buildGeneralWhatsappUrl(whatsappPhone)}
          target="_blank"
          rel="noopener noreferrer"
          className="an-agenda__wa-link"
        >
          ¿Dudas? Escríbenos
        </a>
      </div>
    </div>
  );
};
