export type WeekdayKey = "0" | "1" | "2" | "3" | "4" | "5" | "6";

export interface TimeRange {
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export type WorkingHoursMap = Partial<Record<WeekdayKey | string, TimeRange[]>>;

export interface BusyBlockInput {
  /** Fecha YYYY-MM-DD (opcional si start/end son timestamps ISO completos). */
  date?: string;
  /** Hora "HH:mm" o timestamp ISO-8601 con zona horaria. */
  start: string;
  /** Hora "HH:mm" o timestamp ISO-8601 con zona horaria. */
  end: string;
}

export interface PublicScheduleData {
  timezone: string;
  slotIntervalMinutes?: number;
  workingHours: WorkingHoursMap;
  busyBlocks: BusyBlockInput[];
}

export interface PublicScheduleApiResponse {
  success: boolean;
  data?: PublicScheduleData;
  message?: string;
}

export interface MinuteRange {
  startMin: number;
  endMin: number;
}

export type SegmentKind = "available" | "busy" | "closed" | "break" | "past";

export interface VisualSegment {
  id: string;
  kind: SegmentKind;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  isPast: boolean;
}

export interface AvailableSlot {
  id: string;
  dateKey: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
}

export interface DaySchedule {
  dateKey: string;
  weekday: number;
  dayNumber: number;
  shortName: string;
  longName: string;
  fullDateLabel: string;
  isToday: boolean;
  isPastDay: boolean;
  isClosedDay: boolean;
  hasAvailableSlots: boolean;
  availableCount: number;
  segments: VisualSegment[];
  availableSlots: AvailableSlot[];
}

export interface AgendaServiceItem {
  id: string;
  name: string;
  duration: string;
  durationMinutes: number;
  description: string;
  price: string;
  basePrice: number;
  currency: string;
  categoryId?: string | null;
  imageUrl?: string;
}

export interface SelectedSlotInfo {
  id: string;
  dateKey: string;
  fullDateLabel: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
  scheduleAtIso: string;
  scheduleAtDate: Date;
}

export interface WeekScheduleModel {
  timezone: string;
  slotIntervalMinutes: number;
  weekStartKey: string;
  weekEndKey: string;
  rangeLabel: string;
  rangeStartMin: number;
  rangeEndMin: number;
  hourMarks: number[];
  nowDateKey: string;
  nowMinutes: number;
  days: DaySchedule[];
  hasAnyAvailableSlot: boolean;
  allDaysClosed: boolean;
}
