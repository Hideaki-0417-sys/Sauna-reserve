/**
 * メール送信基盤（Resend REST API）。
 *
 * 環境変数:
 * - RESEND_API_KEY: Resend の API キー
 * - MAIL_FROM: 送信元（例 "sauna ENTO <noreply@example.com>"）
 * - MAIL_TO_STORE: 店舗への通知先（任意）
 *
 * RESEND_API_KEY / MAIL_FROM が未設定の間は送信をスキップする（例外を投げない）。
 * 送信失敗で予約処理を失敗させないため、呼び出し側は結果を待たずに進めてよい。
 */

export type MailMessage = {
  to: string | string[];
  subject: string;
  text: string;
};

export type MailResult =
  | { sent: true }
  | { sent: false; skipped: true; reason: "unconfigured" | "no_recipient" }
  | { sent: false; skipped: false; reason: string };

export function isMailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

export function storeMailAddress(): string | null {
  const value = (process.env.MAIL_TO_STORE || "").trim();
  return value || null;
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!apiKey || !from) {
    return { sent: false, skipped: true, reason: "unconfigured" };
  }

  const to = (Array.isArray(message.to) ? message.to : [message.to])
    .map((addr) => addr.trim())
    .filter(Boolean);
  if (to.length === 0) {
    return { sent: false, skipped: true, reason: "no_recipient" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[mail] Resend error", res.status, detail.slice(0, 500));
      return { sent: false, skipped: false, reason: `resend_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error("[mail] send failed", err);
    return { sent: false, skipped: false, reason: "network_error" };
  }
}

/** 予約処理を止めないための fire-and-forget ラッパー。 */
export function sendMailQuietly(message: MailMessage): void {
  void sendMail(message).catch((err) => {
    console.error("[mail] unexpected error", err);
  });
}
