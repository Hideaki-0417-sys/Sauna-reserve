/**
 * メール送信基盤（Gmail SMTP / Resend REST API）。
 *
 * 環境変数:
 * - GMAIL_USER / GMAIL_APP_PASSWORD: Gmail送信（ドメイン不要）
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
  /** Googleカレンダー招待用の .ics（Gmailが招待として認識する）。 */
  icalEvent?: { method: "REQUEST" | "CANCEL"; content: string };
};

export type MailResult =
  | { sent: true }
  | { sent: false; skipped: true; reason: "unconfigured" | "no_recipient" }
  | { sent: false; skipped: false; reason: string };

export function isMailConfigured(): boolean {
  return Boolean(
    process.env.MAIL_FROM &&
      ((process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) ||
        process.env.RESEND_API_KEY),
  );
}

export function storeMailAddress(): string | null {
  const value = (process.env.MAIL_TO_STORE || "").trim();
  return value || null;
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (!from || (!apiKey && !(gmailUser && gmailPass))) {
    return { sent: false, skipped: true, reason: "unconfigured" };
  }

  const to = (Array.isArray(message.to) ? message.to : [message.to])
    .map((addr) => addr.trim())
    .filter(Boolean);
  if (to.length === 0) {
    return { sent: false, skipped: true, reason: "no_recipient" };
  }

  if (gmailUser && gmailPass) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailPass },
      });
      await transporter.sendMail({
        from,
        to,
        subject: message.subject,
        text: message.text,
        ...(message.icalEvent
          ? {
              icalEvent: {
                method: message.icalEvent.method,
                filename: "invite.ics",
                content: message.icalEvent.content,
              },
            }
          : {}),
      });
      return { sent: true };
    } catch (err) {
      console.error("[mail] gmail send failed", err);
      return { sent: false, skipped: false, reason: "gmail_error" };
    }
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
        ...(message.icalEvent
          ? {
              attachments: [
                {
                  filename: "invite.ics",
                  content: Buffer.from(message.icalEvent.content).toString(
                    "base64",
                  ),
                },
              ],
            }
          : {}),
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
