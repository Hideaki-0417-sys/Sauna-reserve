import {
  bookingCalendarEvent,
  buildInviteIcs,
  calendarInviteAddress,
  type BookingCalendarInfo,
} from "@/lib/calendar/ics";
import { sendMailQuietly } from "@/lib/mail/send";

/**
 * 予約確定・キャンセルをGoogleカレンダーへ反映する招待メールを店舗へ送る。
 * 宛先が未設定なら何もしない。失敗しても予約処理は止めない。
 */
export function sendBookingCalendarInvite(info: BookingCalendarInfo): void {
  const to = calendarInviteAddress();
  if (!to) return;
  const organizer = (process.env.GMAIL_USER || to).trim();
  const event = bookingCalendarEvent(info);
  const ics = buildInviteIcs(event, organizer, to);
  sendMailQuietly({
    to,
    subject: info.cancelled
      ? `【カレンダー取消】${event.title}`
      : `【カレンダー登録】${event.title}`,
    text: [
      info.cancelled
        ? "予約がキャンセルされました。Googleカレンダーの予定も取り消されます。"
        : "予約が確定しました。Googleカレンダーに予定が入ります。",
      "",
      event.title,
      event.description || "",
    ].join("\n"),
    icalEvent: ics,
  });
}
