import React from "react";
import type { DaySchedule, VisualSegment, WeekScheduleModel } from "../types";
import { buildGeneralWhatsappUrl } from "../utils/whatsapp";

interface MobileDayViewProps {
  model: WeekScheduleModel;
  selectedDateKey: string;
  whatsappPhone?: string;
  onSelectDate: (dateKey: string) => void;
}

function getMobileSegmentKindLabel(segment: VisualSegment): string {
  switch (segment.kind) {
    case "busy":
      return "Reservado";
    case "break":
      return "Pausa / No disponible";
    case "past":
      return "Horario pasado";
    case "closed":
      return "Cerrado";
    case "available":
      return "Disponible";
  }
}

export const MobileDayView: React.FC<MobileDayViewProps> = ({
  model,
  selectedDateKey,
  whatsappPhone,
  onSelectDate,
}) => {
  const activeDay: DaySchedule =
    model.days.find((d) => d.dateKey === selectedDateKey) ?? model.days[0];

  // En vista móvil mostramos solo bloques reservados y pausas (sin recuadros "Disponible")
  const visibleSegments = activeDay.segments.filter(
    (s) => s.kind === "busy" || s.kind === "break"
  );

  return (
    <div className="an-agenda__mobile">
      {/* Selector horizontal de días */}
      <div
        className="an-agenda__day-strip"
        role="tablist"
        aria-label="Seleccionar día de la semana"
      >
        {model.days.map((day) => {
          const isSelected = day.dateKey === activeDay.dateKey;
          const statusClass = day.isClosedDay
            ? "is-closed"
            : day.hasAvailableSlots
              ? "has-slots"
              : "is-full";

          return (
            <button
              key={day.dateKey}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`an-agenda__day-tab ${isSelected ? "is-selected" : ""} ${
                day.isToday ? "is-today" : ""
              } ${statusClass}`}
              onClick={() => onSelectDate(day.dateKey)}
            >
              <span className="an-agenda__day-tab-name">{day.shortName}</span>
              <span className="an-agenda__day-tab-num">{day.dayNumber}</span>
              <span
                className="an-agenda__day-tab-dot"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {/* Cabecera del día activo */}
      <div className="an-agenda__mobile-day-head">
        <h3 className="an-agenda__mobile-day-title">
          {activeDay.fullDateLabel}
        </h3>
        {activeDay.isClosedDay && (
          <span className="an-agenda__day-pill an-agenda__day-pill--closed">
            Cerrado
          </span>
        )}
      </div>

      {/* Contenido diario vertical */}
      {activeDay.isClosedDay ? (
        <div className="an-agenda__mobile-empty">
          <p className="an-agenda__mobile-empty-title">
            Día cerrado
          </p>
          <p className="an-agenda__mobile-empty-text">
            No hay atención programada para este día. Selecciona otro día en la barra superior o escríbenos por WhatsApp.
          </p>
        </div>
      ) : visibleSegments.length === 0 ? (
        <div className="an-agenda__mobile-empty">
          <p className="an-agenda__mobile-empty-title">
            {activeDay.isPastDay
              ? "Sin reservas registradas"
              : "Sin horas reservadas aún"}
          </p>
          <p className="an-agenda__mobile-empty-text">
            {activeDay.isPastDay
              ? "Esta jornada ya finalizó."
              : "El resto del horario de atención se encuentra libre. Escríbenos por WhatsApp para coordinar tu hora."}
          </p>
          {!activeDay.isPastDay && (
            <a
              href={buildGeneralWhatsappUrl(whatsappPhone)}
              target="_blank"
              rel="noopener noreferrer"
              className="an-agenda__state-btn"
            >
              Consultar por WhatsApp
            </a>
          )}
        </div>
      ) : (
        <div className="an-agenda__mobile-list" role="tabpanel">
          {visibleSegments.map((segment) => (
            <div
              key={segment.id}
              className={`an-agenda__mobile-slot an-agenda__mobile-slot--${segment.kind} ${
                segment.isPast ? "is-past" : ""
              }`}
            >
              <div className="an-agenda__mobile-slot-info">
                <span className="an-agenda__mobile-slot-time">
                  {segment.startLabel} – {segment.endLabel}
                </span>
                <span className="an-agenda__mobile-slot-label">
                  {getMobileSegmentKindLabel(segment)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
