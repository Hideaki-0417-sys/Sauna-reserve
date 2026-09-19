import { addMinutes } from "date-fns";
import { calcBookingTotal } from "@/lib/booking/pricing";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
} from "@/lib/booking/shared";
import { DEFAULT_FACILITY, type Post } from "@/types/database";

export type EventCheckoutPost = Pick<
  Post,
  | "id"
  | "slug"
  | "title"
  | "booking_enabled"
  | "booking_start_at"
  | "booking_guests"
>;

/** イベント予約の確認・支払いURLを組み立てる */
export function buildEventConfirmHref(post: EventCheckoutPost): string | null {
  if (!post.booking_enabled || !post.booking_start_at) return null;

  const start = new Date(post.booking_start_at);
  if (Number.isNaN(start.getTime())) return null;

  const guests = Math.max(1, post.booking_guests || DEFAULT_FACILITY.base_guests);
  const end = addMinutes(start, DEFAULT_FACILITY.slot_duration_minutes);
  const pricing = calcBookingTotal({
    settings: DEFAULT_FACILITY,
    guestCount: guests,
    options: [],
    menus: [],
  });

  const q = new URLSearchParams({
    day: formatBookingDateKey(start.toISOString()),
    slot: formatBookingTimeLabel(start.toISOString(), end.toISOString()),
    start: start.toISOString(),
    guests: String(guests),
    aroma: "イベント",
    aromaId: "event",
    swim: "bring",
    swimLabel: "イベント指定",
    total: String(pricing.total),
    extra: String(pricing.extraGuestFee),
    base: String(pricing.sessionBase),
    options: "0",
    event: post.slug,
    eventTitle: post.title,
    postId: post.id || "",
  });

  return `/booking/confirm?${q.toString()}`;
}

/** datetime-local 用（Asia/Tokyo） */
export function toTokyoDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** datetime-local（東京壁時計）→ ISO */
export function fromTokyoDatetimeLocal(local: string): string | null {
  const m = local.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const iso = new Date(
    `${y}-${mo}-${d}T${h}:${mi}:00+09:00`,
  ).toISOString();
  return iso;
}
