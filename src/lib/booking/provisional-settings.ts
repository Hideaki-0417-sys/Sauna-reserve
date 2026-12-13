/**
 * 仮押さえ・仮予約の有効期限（分単位）。
 * facility_settings.provisional_hold_minutes / provisional_payment_minutes で
 * 管理画面から変更できる。列が未作成（migration未適用）の間は初期値を使う。
 */

/** 確認画面の仮押さえ（分）。 */
export const DEFAULT_PROVISIONAL_HOLD_MINUTES = 10;
/** 決済待ち仮予約の期限（分）。初期値は24時間。 */
export const DEFAULT_PROVISIONAL_PAYMENT_MINUTES = 1440;

export const MIN_PROVISIONAL_HOLD_MINUTES = 1;
export const MAX_PROVISIONAL_HOLD_MINUTES = 1440;
export const MIN_PROVISIONAL_PAYMENT_MINUTES = 1;
export const MAX_PROVISIONAL_PAYMENT_MINUTES = 60 * 24 * 30;

export function clampHoldMinutes(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_PROVISIONAL_HOLD_MINUTES;
  return Math.max(
    MIN_PROVISIONAL_HOLD_MINUTES,
    Math.min(MAX_PROVISIONAL_HOLD_MINUTES, n),
  );
}

export function clampPaymentMinutes(value: unknown): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) {
    return DEFAULT_PROVISIONAL_PAYMENT_MINUTES;
  }
  return Math.max(
    MIN_PROVISIONAL_PAYMENT_MINUTES,
    Math.min(MAX_PROVISIONAL_PAYMENT_MINUTES, n),
  );
}

/** 「30分」「24時間」「2日」のような読みやすい表記。 */
export function formatMinutesLabel(minutes: number): string {
  const m = Math.max(1, Math.floor(minutes) || 1);
  if (m < 60) return `${m}分`;
  if (m % (60 * 24) === 0) return `${m / (60 * 24)}日`;
  if (m % 60 === 0) return `${m / 60}時間`;
  return `${Math.floor(m / 60)}時間${m % 60}分`;
}

export function provisionalNoticeMinutes(paymentMinutes: number) {
  return `この時点では仮予約です。${formatMinutesLabel(paymentMinutes)}以内に店舗が決済を確認すると本予約になります。確認できない場合、仮予約は取り消されます。`;
}
