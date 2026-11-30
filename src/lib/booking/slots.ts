import {
  addDays,
  addMinutes,
  format,
} from "date-fns";
import type { FacilitySettings } from "@/types/database";
import { parseDateKey, tokyoDateKey } from "@/lib/booking/window";

export type SlotCandidate = {
  start: Date;
  end: Date;
  occupiedUntil: Date;
  label: string;
  /** Asia/Tokyo wall clock HH:mm of start (stable across server TZ). */
  startHm: string;
};

/**
 * Build an absolute Date for a Tokyo wall-clock time on a calendar date.
 * `hm` may be 24:xx (rolls to next day).
 */
export function tokyoWallDate(dateKey: string, hm: string): Date {
  const [hRaw, mRaw] = hm.slice(0, 5).split(":");
  let hours = Number(hRaw);
  const minutes = Number(mRaw || 0);
  let key = dateKey;
  if (hours >= 24) {
    key = format(addDays(parseDateKey(dateKey), 1), "yyyy-MM-dd");
    hours -= 24;
  }
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return new Date(`${key}T${hh}:${mm}:00+09:00`);
}

/** @deprecated Prefer tokyoWallDate(dateKey, hm). Kept for call sites that pass a Date. */
export function parseHm(base: Date, hm: string) {
  return tokyoWallDate(tokyoDateKey(base), hm);
}

/** Close may be next calendar day when it is at/after midnight (00:30 or 24:30). */
export function resolveOpenClose(
  dateKey: string,
  openTime: string,
  closeTime: string,
) {
  const open = tokyoWallDate(dateKey, openTime);
  let close = tokyoWallDate(dateKey, closeTime);
  if (close <= open) {
    close = addDays(close, 1);
  }
  return { open, close };
}

function formatSlotLabel(start: Date, end: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function tokyoHmFromDate(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

/** 予約の開始時刻の刻み。利用時間とは別。 */
export const SLOT_START_STEP_MINUTES = 30;

/**
 * Bookable start times for a Tokyo calendar day (YYYY-MM-DD).
 * Starts step every 30 minutes. Each start occupies the session plus cleaning,
 * and a later start that overlaps that range is omitted when occupiedRanges
 * are passed.
 */
export function generateDaySlotsForDateKey(
  dateKey: string,
  settings: Pick<
    FacilitySettings,
    | "open_time"
    | "close_time"
    | "slot_duration_minutes"
    | "cleaning_buffer_minutes"
  >,
  occupiedRanges: { start: Date; occupiedUntil: Date }[] = [],
  stepMinutes?: number,
): SlotCandidate[] {
  const session = settings.slot_duration_minutes;
  const buffer = settings.cleaning_buffer_minutes;
  const step = stepMinutes ?? SLOT_START_STEP_MINUTES;

  const { open, close } = resolveOpenClose(
    dateKey,
    settings.open_time,
    settings.close_time,
  );

  const slots: SlotCandidate[] = [];
  let cursor = open;

  while (addMinutes(cursor, session) <= close) {
    const start = cursor;
    const end = addMinutes(start, session);
    const occupiedUntil = addMinutes(start, session + buffer);

    const overlaps = occupiedRanges.some(
      (r) => start < r.occupiedUntil && occupiedUntil > r.start,
    );

    if (!overlaps) {
      slots.push({
        start,
        end,
        occupiedUntil,
        label: formatSlotLabel(start, end),
        startHm: tokyoHmFromDate(start),
      });
    }

    cursor = addMinutes(cursor, step);
  }

  return slots;
}

/**
 * Generate slots for a calendar Date (uses Asia/Tokyo date of that instant /
 * local Y-M-D when constructed as date-only).
 */
export function generateDaySlots(
  day: Date,
  settings: Pick<
    FacilitySettings,
    | "open_time"
    | "close_time"
    | "slot_duration_minutes"
    | "cleaning_buffer_minutes"
  >,
  occupiedRanges: { start: Date; occupiedUntil: Date }[] = [],
  stepMinutes?: number,
): SlotCandidate[] {
  // Prefer local Y-M-D when the Date was built as calendar-only (browser JP /
  // Node). Fall back to Tokyo key for absolute instants.
  const y = day.getFullYear();
  const m = day.getMonth();
  const d = day.getDate();
  const asLocalMidnight = new Date(y, m, d).getTime() === day.getTime();
  const dateKey = asLocalMidnight
    ? format(day, "yyyy-MM-dd")
    : tokyoDateKey(day);
  return generateDaySlotsForDateKey(
    dateKey,
    settings,
    occupiedRanges,
    stepMinutes,
  );
}

export function calcOccupiedUntil(
  start: Date,
  sessionMinutes = 120,
  cleaningMinutes = 30,
) {
  return {
    end: addMinutes(start, sessionMinutes),
    occupiedUntil: addMinutes(start, sessionMinutes + cleaningMinutes),
  };
}

/**
 * Reinterpret a timestamptz that was wrongly saved as "UTC wall = Tokyo wall"
 * (legacy bug on UTC servers).
 */
export function legacyUtcWallAsTokyo(iso: string): Date {
  const d = new Date(iso);
  const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  const hm = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return tokyoWallDate(key, hm);
}
