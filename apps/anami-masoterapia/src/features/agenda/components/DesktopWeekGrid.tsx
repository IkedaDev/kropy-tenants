import React from "react";
import type { DaySchedule, VisualSegment, WeekScheduleModel } from "../types";
import { buildSlotWhatsappUrl } from "../utils/whatsapp";
import { pad2 } from "../utils/timezone";

interface DesktopWeekGridProps {
  model: WeekScheduleModel;
  whatsappPhone?: string;
}

const HOUR_HEIGHT_REM = 6.8;

function getSegmentLabel(segment: VisualSegment): string {
  switch (segment.kind) {
    case "busy":
      return "Reservado";
    case "break":
      return "Pausa";
    case "closed":
      return "Cerrado";
    case "past":
      return "Pasado";
    case "available":
      return segment.startLabel;
  }
}

export const DesktopWeekGrid: React.FC<DesktopWeekGridProps> = ({
  model,
  whatsappPhone,
}) => {
  const totalMinutes = Math.max(60, model.rangeEndMin - model.rangeStartMin);
  const totalHours = totalMinutes / 60;
  const trackHeightRem = totalHours * HOUR_HEIGHT_REM;

  const showNowLine =
    model.nowMinutes >= model.rangeStartMin &&
    model.nowMinutes <= model.rangeEndMin;
  const nowPercent = ((model.nowMinutes - model.rangeStartMin) / totalMinutes) * 100;

  // Marcas horarias excluyendo la última para las líneas horizontales internas
  const rowHours = model.hourMarks.slice(0, -1);

  const renderDayColumn = (day: DaySchedule) => {
    if (day.isClosedDay) {
      return (
        <div
          key={day.dateKey}
          className={`an-agenda__day-track an-agenda__day-track--closed ${
            day.isToday ? "is-today" : ""
          }`}
          style={{ height: `${trackHeightRem}rem` }}
          aria-label={`${day.fullDateLabel}: Cerrado`}
        >
          <div className="an-agenda__closed-badge">Cerrado</div>
        </div>
      );
    }

    return (
      <div
        key={day.dateKey}
        className={`an-agenda__day-track ${day.isToday ? "is-today" : ""}`}
        style={{ height: `${trackHeightRem}rem` }}
      >
        {/* Líneas guía horarias de fondo */}
        <div className="an-agenda__hour-lines" aria-hidden="true">
          {rowHours.map((hour) => (
            <div
              key={hour}
              className="an-agenda__hour-line"
              style={{ height: `${HOUR_HEIGHT_REM}rem` }}
            />
          ))}
        </div>

        {/* Segmentos clasificados */}
        {day.segments.map((segment) => {
          const topPercent =
            ((segment.startMin - model.rangeStartMin) / totalMinutes) * 100;
          const heightPercent =
            ((segment.endMin - segment.startMin) / totalMinutes) * 100;
          const duration = segment.endMin - segment.startMin;

          if (segment.kind === "available") {
            const href = buildSlotWhatsappUrl(
              whatsappPhone,
              day.fullDateLabel,
              segment.startLabel
            );

            return (
              <a
                key={segment.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="an-agenda__segment an-agenda__segment--available"
                style={{
                  top: `${topPercent}%`,
                  height: `${heightPercent}%`,
                }}
                aria-label={`Consultar disponibilidad el ${day.fullDateLabel} a las ${segment.startLabel} hrs por WhatsApp`}
                title={`Disponible ${segment.startLabel} – ${segment.endLabel} · Clic para consultar por WhatsApp`}
              />
            );
          }

          return (
            <div
              key={segment.id}
              className={`an-agenda__segment an-agenda__segment--${segment.kind} ${
                segment.isPast ? "is-past" : ""
              }`}
              style={{
                top: `${topPercent}%`,
                height: `${heightPercent}%`,
              }}
              aria-label={`${getSegmentLabel(segment)} de ${segment.startLabel} a ${segment.endLabel}`}
              title={`${getSegmentLabel(segment)} (${segment.startLabel} – ${segment.endLabel})`}
            >
              {segment.kind === "busy" && (
                <div className="an-agenda__segment-inner">
                  <span className="an-agenda__segment-time">
                    {segment.startLabel} – {segment.endLabel}
                  </span>
                  {duration >= 30 && (
                    <span className="an-agenda__segment-status">Reservado</span>
                  )}
                </div>
              )}

              {segment.kind === "break" && duration >= 30 && (
                <span className="an-agenda__segment-muted-label">
                  No disponible
                </span>
              )}
            </div>
          );
        })}

        {/* Indicador de hora actual en la columna de hoy */}
        {day.isToday && showNowLine && (
          <div
            className="an-agenda__now-line"
            style={{ top: `${nowPercent}%` }}
            aria-hidden="true"
          >
            <span className="an-agenda__now-dot" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="an-agenda__desktop" aria-label="Calendario semanal de disponibilidad">
      <div className="an-agenda__grid-header">
        <div className="an-agenda__time-corner">Hora</div>
        {model.days.map((day) => (
          <div
            key={day.dateKey}
            className={`an-agenda__day-head ${day.isToday ? "is-today" : ""} ${
              day.isClosedDay ? "is-closed" : ""
            }`}
          >
            <span className="an-agenda__day-short">{day.shortName}</span>
            <span className="an-agenda__day-num">{day.dayNumber}</span>
            {day.isClosedDay && (
              <span className="an-agenda__day-pill an-agenda__day-pill--closed">
                Cerrado
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="an-agenda__grid-body">
        {/* Columna izquierda de horas */}
        <div
          className="an-agenda__time-axis"
          style={{ height: `${trackHeightRem}rem` }}
          aria-hidden="true"
        >
          {model.hourMarks.map((hour, idx) => {
            const isLast = idx === model.hourMarks.length - 1;
            return (
              <div
                key={hour}
                className={`an-agenda__time-tick ${isLast ? "is-last" : ""}`}
                style={{ top: `${idx * HOUR_HEIGHT_REM}rem` }}
              >
                {pad2(hour)}:00
              </div>
            );
          })}
        </div>

        {/* 7 columnas de días */}
        {model.days.map(renderDayColumn)}
      </div>
    </div>
  );
};
