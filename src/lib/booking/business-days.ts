import { tokyoDateKey } from "@/lib/booking/window";

export const DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

function nextDateKey(key: string) {
  const noon = new Date(`${key}T12:00:00+09:00`).getTime() + DAY_MS;
  return tokyoDateKey(new Date(noon));
}

function isWeekend(key: string) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    weekday: "short",
  }).format(new Date(`${key}T12:00:00+09:00`));
  return weekday === "Sat" || weekday === "Sun";
}

/** 申し込んだ日の翌営業日から数えて N 営業日目の 23:59（東京）。土日は数えない。 */
export function paymentConfirmDeadline(from: Date, businessDays: number) {
  const days = Math.max(1, Math.min(14, Math.floor(businessDays) || DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS));
  let key = tokyoDateKey(from);
  let left = days;
  while (left > 0) {
    key = nextDateKey(key);
    if (!isWeekend(key)) left -= 1;
  }
  return new Date(`${key}T23:59:59+09:00`);
}

export function formatTokyoDeadline(date: Date) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

export function provisionalNotice(businessDays: number) {
  const days = Math.max(1, Math.floor(businessDays) || DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS);
  return `この時点では仮予約です。${days}営業日以内に店舗が決済を確認すると本予約になります。確認できない場合、仮予約は取り消されます。`;
}
