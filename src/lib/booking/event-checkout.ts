import { addMinutes } from "date-fns";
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
  | "booking_price_yen"
>;

/** 営業時間内の30分刻み（カレンダー＋時刻セレクト用） */
export const EVENT_TIME_OPTIONS: string[] = (() => {
  const out: string[] = [];
  for (let h = 7; h <= 22; h++) {
    for (const m of [0, 30]) {
      if (h === 7 && m === 0) continue;
      if (h === 22 && m === 30) continue;
      out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return out;
})();

/** イベント予約の確認・支払いURLを組み立てる */
export function buildEventConfirmHref(post: EventCheckoutPost): string | null {
  if (!post.booking_enabled || !post.booking_start_at) return null;

  const start = new Date(post.booking_start_at);
  if (Number.isNaN(start.getTime())) return null;

  const guests = Math.max(1, post.booking_guests || DEFAULT_FACILITY.base_guests);
  const end = addMinutes(start, DEFAULT_FACILITY.slot_duration_minutes);
  const total = Math.max(
    0,
    Number(post.booking_price_yen) || DEFAULT_FACILITY.base_price_yen,
  );

  const q = new URLSearchParams({
    day: formatBookingDateKey(start.toISOString()),
    slot: formatBookingTimeLabel(start.toISOString(), end.toISOString()),
    start: start.toISOString(),
    guests: String(guests),
    aroma: "イベント",
    aromaId: "event",
    swim: "bring",
    swimLabel: "イベント指定",
    total: String(total),
    extra: "0",
    base: String(total),
    options: "0",
    event: post.slug,
    eventTitle: post.title,
    postId: post.id || "",
  });

  return `/booking/confirm?${q.toString()}`;
}

export function toTokyoDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function toTokyoTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = parts.find((p) => p.type === "hour")?.value || "00";
  const m = parts.find((p) => p.type === "minute")?.value || "00";
  return `${h}:${m}`;
}

/** 日付（カレンダー）＋時刻（セレクト）→ ISO */
export function combineTokyoDateAndTime(
  date: string,
  time: string,
): string | null {
  const dm = date.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = time.trim().match(/^(\d{2}):(\d{2})$/);
  if (!dm || !tm) return null;
  return new Date(`${date}T${time}:00+09:00`).toISOString();
}

export function formatEventPrice(yen: number | null | undefined) {
  const n = Math.max(0, Number(yen) || 0);
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(n);
}
