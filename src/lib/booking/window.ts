import { addDays, addMinutes, startOfDay } from "date-fns";

export const FACILITY_TZ = "Asia/Tokyo";
export const DEFAULT_BOOKING_HORIZON_DAYS = 14;
export const DEFAULT_CUTOFF_MINUTES = 15;

/** YYYY-MM-DD in Asia/Tokyo for an instant. */
export function tokyoDateKey(instant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FACILITY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** Parse YYYY-MM-DD into a local calendar Date at 00:00 (date-only comparisons). */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return startOfDay(new Date(y, m - 1, d));
}

/** Calendar "today" in Asia/Tokyo (rolls at JST midnight). */
export function tokyoToday(now: Date = new Date()): Date {
  return parseDateKey(tokyoDateKey(now));
}

export function bookingWindowEnd(
  now: Date = new Date(),
  horizonDays: number = DEFAULT_BOOKING_HORIZON_DAYS,
): Date {
  return addDays(tokyoToday(now), Math.max(0, horizonDays));
}

/** Inclusive: today .. today+horizonDays (Tokyo calendar). */
export function isWithinBookingWindow(
  day: Date,
  now: Date = new Date(),
  horizonDays: number = DEFAULT_BOOKING_HORIZON_DAYS,
): boolean {
  const dayKey = tokyoDateKey(day);
  const todayKey = tokyoDateKey(now);
  const endKey = tokyoDateKey(bookingWindowEnd(now, horizonDays));
  return dayKey >= todayKey && dayKey <= endKey;
}

/**
 * Date when customers can first book `day`: day − horizonDays.
 * Message: 「〇月〇日に予約受付を開始予定です」
 */
export function bookingOpensOn(
  day: Date,
  horizonDays: number = DEFAULT_BOOKING_HORIZON_DAYS,
): Date {
  return addDays(startOfDay(day), -Math.max(0, horizonDays));
}

export function formatBookingOpensMessage(
  day: Date,
  horizonDays: number = DEFAULT_BOOKING_HORIZON_DAYS,
): string {
  const opens = bookingOpensOn(day, horizonDays);
  return `${opens.getMonth() + 1}月${opens.getDate()}日に予約受付を開始予定です`;
}

/** true when now is past (slotStart − cutoffMinutes). */
export function isPastCutoff(
  slotStart: Date,
  cutoffMinutes: number = DEFAULT_CUTOFF_MINUTES,
  now: Date = new Date(),
): boolean {
  const deadline = addMinutes(slotStart, -Math.max(0, cutoffMinutes));
  return now.getTime() > deadline.getTime();
}

export function clampRangeStartToWindow(
  rangeStart: Date,
  now: Date = new Date(),
  horizonDays: number = DEFAULT_BOOKING_HORIZON_DAYS,
): Date {
  const today = tokyoToday(now);
  const end = bookingWindowEnd(now, horizonDays);
  const d = startOfDay(rangeStart);
  if (d < today) return today;
  if (d > end) return end;
  return d;
}
