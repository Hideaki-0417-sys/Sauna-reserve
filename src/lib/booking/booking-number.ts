import { tokyoDateKey } from "@/lib/booking/window";

/**
 * 予約番号 ENTO-YYMMDD-XXXX。
 * 本来の採番はDBトリガー（migration 20261213000000）が行い、衝突しない。
 * ここは migration 未適用時など、DBから番号が返らない場合の表示用フォールバック。
 */
export function fallbackBookingNumber(from: Date = new Date()): string {
  const key = tokyoDateKey(from); // YYYY-MM-DD
  const yymmdd = key.slice(2).replace(/-/g, "");
  const suffix = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `ENTO-${yymmdd}-${suffix}`;
}

export function isBookingNumber(value: unknown): value is string {
  return typeof value === "string" && /^ENTO-\d{6}-\d{4,}$/.test(value);
}
