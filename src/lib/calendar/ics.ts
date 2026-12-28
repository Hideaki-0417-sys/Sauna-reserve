/**
 * Googleカレンダー連携（無料・追加設定なし）。
 *
 * 1. 予約確定時に店舗（entosauna@gmail.com）へ .ics 招待メールを送る。
 *    Gmailが招待として認識し、Googleカレンダーへ自動で入る。
 * 2. /api/calendar/feed のiCalフィードを購読すれば、通常予約・イベントを
 *    まとめてカレンダーで見られる（CALENDAR_FEED_TOKEN 設定時のみ有効）。
 * 3. 管理画面の「Googleカレンダーに追加」ボタン（テンプレートURL）。
 *
 * 環境変数（すべて任意）:
 * - GOOGLE_CALENDAR_ID: 追加先カレンダーID（既定: sauna ENTO 予約）
 * - CALENDAR_INVITE_TO: 招待メールの宛先（既定: MAIL_TO_STORE → GMAIL_USER）
 * - CALENDAR_FEED_TOKEN: フィード購読用トークン
 */

export const DEFAULT_GOOGLE_CALENDAR_ID =
  "07abe24d2adbece7cb341446b3095190ea02a706f2cf49c29e15feabd5174893@group.calendar.google.com";

export const STORE_LOCATION =
  "sauna ENTO 東京都港区麻布十番1丁目11-10 Across10 4階";

export type CalendarEventInput = {
  uid: string;
  title: string;
  startAt: string | Date;
  endAt: string | Date;
  description?: string;
  location?: string;
  cancelled?: boolean;
};

export function googleCalendarId(): string {
  return (process.env.GOOGLE_CALENDAR_ID || "").trim() || DEFAULT_GOOGLE_CALENDAR_ID;
}

/** 招待メールの宛先。未設定なら null（送信スキップ）。 */
export function calendarInviteAddress(): string | null {
  const value = (
    process.env.CALENDAR_INVITE_TO ||
    process.env.MAIL_TO_STORE ||
    process.env.GMAIL_USER ||
    ""
  ).trim();
  return value || null;
}

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** 20261228T110000Z 形式（UTC）。 */
export function formatIcsUtc(value: string | Date): string {
  const d = toDate(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** RFC5545 の行折り返し（75オクテット目安、日本語は短めに）。 */
function foldLine(line: string): string {
  if (line.length <= 60) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 60));
  rest = rest.slice(60);
  while (rest.length > 59) {
    parts.push(` ${rest.slice(0, 59)}`);
    rest = rest.slice(59);
  }
  if (rest) parts.push(` ${rest}`);
  return parts.join("\r\n");
}

function veventLines(
  event: CalendarEventInput,
  opts: { organizerEmail?: string; attendeeEmail?: string; sequence?: number },
): string[] {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(event.startAt)}`,
    `DTEND:${formatIcsUtc(event.endAt)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.location || STORE_LOCATION)}`,
    `STATUS:${event.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    `SEQUENCE:${opts.sequence ?? (event.cancelled ? 1 : 0)}`,
  ];
  if (event.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }
  if (opts.organizerEmail) {
    lines.push(`ORGANIZER;CN=sauna ENTO:mailto:${opts.organizerEmail}`);
  }
  if (opts.attendeeEmail) {
    lines.push(
      `ATTENDEE;CN=sauna ENTO;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED:mailto:${opts.attendeeEmail}`,
    );
  }
  lines.push("END:VEVENT");
  return lines;
}

/** 招待メール用の .ics（METHOD:REQUEST / CANCEL）。 */
export function buildInviteIcs(
  event: CalendarEventInput,
  organizerEmail: string,
  attendeeEmail: string,
): { method: "REQUEST" | "CANCEL"; content: string } {
  const method = event.cancelled ? "CANCEL" : "REQUEST";
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//sauna ENTO//booking//JA",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    ...veventLines(event, { organizerEmail, attendeeEmail }),
    "END:VCALENDAR",
  ];
  return { method, content: lines.map(foldLine).join("\r\n") + "\r\n" };
}

/** 購読フィード用の .ics（複数イベント）。 */
export function buildFeedIcs(events: CalendarEventInput[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//sauna ENTO//booking//JA",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:sauna ENTO 予約",
    "X-WR-TIMEZONE:Asia/Tokyo",
    ...events.flatMap((event) => veventLines(event, {})),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** 管理画面ボタン用: Googleカレンダー追加URL（追加先カレンダー指定付き）。 */
export function googleCalendarAddUrl(event: CalendarEventInput): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatIcsUtc(event.startAt)}/${formatIcsUtc(event.endAt)}`,
    details: event.description || "",
    location: event.location || STORE_LOCATION,
    src: googleCalendarId(),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export type BookingCalendarInfo = {
  bookingId: string;
  bookingNumber?: string | null;
  customerName: string;
  guests: number;
  totalYen: number;
  startAt: string;
  endAt: string;
  eventTitle?: string | null;
  cancelled?: boolean;
};

export function bookingCalendarEvent(info: BookingCalendarInfo): CalendarEventInput {
  const title = info.eventTitle
    ? `【イベント】${info.eventTitle}（${info.customerName}様 ${info.guests}名）`
    : `【通常予約】${info.customerName}様 ${info.guests}名`;
  const description = [
    info.bookingNumber ? `予約番号：${info.bookingNumber}` : null,
    `お名前：${info.customerName} 様`,
    `人数：${info.guests}名`,
    `金額：${info.totalYen.toLocaleString("ja-JP")}円`,
    "管理画面：https://sauna-reserve-gold.vercel.app/admin/bookings",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    uid: `booking-${info.bookingId}@sauna-ento`,
    title,
    startAt: info.startAt,
    endAt: info.endAt,
    description,
    cancelled: info.cancelled,
  };
}
