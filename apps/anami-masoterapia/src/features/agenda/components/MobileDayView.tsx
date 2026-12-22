import React from "react";
import type { PublicActiveOffer } from "@ikedadev/sdk";
import type {
  AgendaServiceItem,
  DaySchedule,
  SelectedSlotInfo,
  WeekScheduleModel,
} from "../types";
import { buildZonedSlotTimestamp } from "../utils/timezone";
import { evaluateServiceOffersAt } from "../utils/offers";

interface MobileDayViewProps {
  model: WeekScheduleModel;
  selectedDateKey: string;
  selectedService: AgendaServiceItem | null;
  offers: readonly PublicActiveOffer[];
  now: Date;
  selectedSlotId: string | null;
  onSelectDate: (dateKey: string) => void;
  onSelectSlot: (slot: SelectedSlotInfo) => void;
}

export const MobileDayView: React.FC<MobileDayViewProps> = ({
  model,
  selectedDateKey,
  selectedService,
  offers,
  now,
  selectedSlotId,
  onSelectDate,
  onSelectSlot,
}) => {
  const activeDay: DaySchedule =
    model.days.find((d) => d.dateKey === selectedDateKey) ?? model.days[0];

  const availableSlots = activeDay.availableSlots;
  const busyCount = activeDay.segments.filter((s) => s.kind === "busy").length;

  return (
    <div className="an-agenda__mobile">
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
              <span className="an-agenda__day-tab-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="an-agenda__mobile-day-head">
        <h4 className="an-agenda__mobile-day-title">
          {activeDay.fullDateLabel}
        </h4>
        {activeDay.isClosedDay ? (
          <span className="an-agenda__day-pill an-agenda__day-pill--closed">
            Cerrado
          </span>
        ) : (
          <span className="an-agenda__mobile-count">
            {availableSlots.length > 0
              ? `${availableSlots.length} bloques disponibles`
              : "Sin cupos libres"}
          </span>
        )}
      </div>

      {activeDay.isClosedDay ? (
        <div className="an-agenda__mobile-empty">
          <p className="an-agenda__mobile-empty-title">Día cerrado</p>
          <p className="an-agenda__mobile-empty-text">
            No hay atención programada para este día. Elige otro día en la barra superior.
          </p>
        </div>
      ) : availableSlots.length === 0 ? (
        <div className="an-agenda__mobile-empty">
          <p className="an-agenda__mobile-empty-title">
            {activeDay.isPastDay
              ? "Jornada finalizada"
              : "Sin bloques disponibles"}
          </p>
          <p className="an-agenda__mobile-empty-text">
            {activeDay.isPastDay
              ? "Selecciona un día futuro para ver horarios disponibles."
              : "Todos los cupos de este día ya están tomados. Prueba otro día o la semana siguiente."}
          </p>
        </div>
      ) : (
        <div className="an-agenda__mobile-slots-wrap" role="tabpanel">
          <div className="an-agenda__mobile-slot-grid">
            {availableSlots.map((slot) => {
              const isSelected = selectedSlotId === slot.id;
              const stamped = buildZonedSlotTimestamp(
                slot.dateKey,
                slot.startMin,
                model.timezone
              );
              const offerEval = selectedService
                ? evaluateServiceOffersAt(selectedService, offers, {
                    now,
                    scheduleAt: stamped.date,
                  })
                : null;
              const isHappyHour = Boolean(offerEval?.isHappyHour);

              return (
                <button
                  key={slot.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`an-agenda__mobile-slot-btn ${
                    isHappyHour ? "is-happy-hour" : ""
                  } ${isSelected ? "is-selected" : ""}`}
                  onClick={() =>
                    onSelectSlot({
                      id: slot.id,
                      dateKey: slot.dateKey,
                      fullDateLabel: activeDay.fullDateLabel,
                      startMin: slot.startMin,
                      endMin: slot.endMin,
                      startLabel: slot.startLabel,
                      endLabel: slot.endLabel,
                      scheduleAtIso: stamped.iso,
                      scheduleAtDate: stamped.date,
                    })
                  }
                >
                  <span className="an-agenda__mobile-slot-btn-time">
                    {slot.startLabel}
                  </span>
                  {isHappyHour && offerEval?.discountLabel && (
                    <span className="an-agenda__mobile-slot-btn-tag">
                      Happy Hour · {offerEval.discountLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {busyCount > 0 && (
            <p className="an-agenda__mobile-busy-note">
              Los horarios ya reservados no se muestran para facilitar tu elección.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
