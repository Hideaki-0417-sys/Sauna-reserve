import {
  addDays,
  addMinutes,
  format,
  parse,
  setHours,
  setMinutes,
} from "date-fns";
import type { FacilitySettings } from "@/types/database";

export type SlotCandidate = {
  start: Date;
  end: Date;
  occupiedUntil: Date;
  label: string;
};

/** Parse HH:mm; supports 24:xx (e.g. 24:30 = next-day 00:30). */
export function parseHm(base: Date, hm: string) {
  const [hRaw, mRaw] = hm.slice(0, 5).split(":");
  let hours = Number(hRaw);
  const minutes = Number(mRaw || 0);
  let day = base;
  if (hours >= 24) {
    day = addDays(base, 1);
    hours -= 24;
  }
  return setMinutes(setHours(day, hours), minutes);
}

/** Close may be next calendar day when it is at/after midnight (00:30 or 24:30). */
export function resolveOpenClose(
  day: Date,
  openTime: string,
  closeTime: string,
) {
  const open = parseHm(day, openTime);
  let close = parseHm(day, closeTime);
  if (close <= open) {
    close = addDays(close, 1);
  }
  return { open, close };
}

function formatSlotLabel(start: Date, end: Date) {
  const endLabel =
    end.getDate() !== start.getDate()
      ? format(end, "HH:mm") // 00:30
      : format(end, "HH:mm");
  return `${format(start, "HH:mm")} – ${endLabel}`;
}

/**
 * Fixed bookable windows for a calendar day.
 * Default: 2h session + 30m buffer (e.g. 07:30–09:30 … 22:30–00:30).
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
  const session = settings.slot_duration_minutes;
  const buffer = settings.cleaning_buffer_minutes;
  const step = stepMinutes ?? session + buffer;

  const { open, close } = resolveOpenClose(
    day,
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
      });
    }

    cursor = addMinutes(cursor, step);
  }

  return slots;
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
