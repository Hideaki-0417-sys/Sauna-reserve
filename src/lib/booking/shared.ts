import type { BookingStatus } from "@/types/database";

export type OccupiedSlot = {
  startAt: string;
  occupiedUntil: string;
  status: BookingStatus;
};

export type BookingListItem = {
  id: string;
  bookingNumber?: string | null;
  date: string;
  time: string;
  name: string;
  guests: number;
  aroma: string;
  swim: "rental" | "bring";
  total: number;
  status: "confirmed" | "cancelled" | "held" | "provisional";
  visited: boolean;
  aromaChecked: boolean;
  swimChecked: boolean;
  memo: string;
  startAt: string;
  endAt?: string;
  userId: string | null;
  postId?: string | null;
  kind?: "sauna" | "event";
};

export type EventListGroup = {
  id: string;
  slug: string;
  title: string;
  date: string;
  time: string;
  startAt: string | null;
  guests: number;
  priceYen: number;
  note: string;
  isPublished: boolean;
  /** 定期開催の説明。単発は null。 */
  recurrenceLabel?: string | null;
  bookings: BookingListItem[];
};

export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
) {
  return aStart < bEnd && aEnd > bStart;
}

export function isSlotOccupied(
  slotStart: Date,
  slotOccupiedUntil: Date,
  occupied: OccupiedSlot[],
) {
  return occupied.some((o) =>
    rangesOverlap(
      slotStart,
      slotOccupiedUntil,
      new Date(o.startAt),
      new Date(o.occupiedUntil),
    ),
  );
}

function tokyoHm(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatBookingTimeLabel(startAt: string, endAt: string) {
  return `${tokyoHm(startAt)}–${tokyoHm(endAt)}`;
}

export function formatBookingDateKey(startAt: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(startAt));
}

export function mapDbStatus(
  status: BookingStatus,
  holdExpiresAt: string | null,
  holdKind?: string | null,
): BookingListItem["status"] {
  if (status === "cancelled" || status === "refunded") return "cancelled";
  if (status === "pending_payment") {
    if (!holdExpiresAt || new Date(holdExpiresAt).getTime() <= Date.now()) {
      return "cancelled";
    }
    if (holdKind === "checkout") return "held";
    if (
      holdKind === "provisional" ||
      new Date(holdExpiresAt).getTime() - Date.now() > 2 * 60 * 60 * 1000
    ) {
      return "provisional";
    }
    return "held";
  }
  return "confirmed";
}
