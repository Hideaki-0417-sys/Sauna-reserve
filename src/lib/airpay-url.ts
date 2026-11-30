const AIRPAY_URL_ERROR =
  "Airペイの決済URLは https:// で始まる形式で入力してください。";

/** 空欄は未設定。入力がある場合は https:// のURLだけを返す。 */
export function parseAirpayPaymentUrl(raw: unknown): {
  url: string | null;
  error?: string;
} {
  if (raw == null) return { url: null };
  const text = String(raw).trim();
  if (!text) return { url: null };
  if (/[\s\u0000-\u001f]/.test(text) || !text.toLowerCase().startsWith("https://")) {
    return { url: null, error: AIRPAY_URL_ERROR };
  }

  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return { url: null, error: AIRPAY_URL_ERROR };
  }

  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
    return { url: null, error: AIRPAY_URL_ERROR };
  }

  return { url: parsed.href };
}
