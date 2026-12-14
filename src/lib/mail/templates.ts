import { formatYen} from "@/lib/booking/pricing";
import { formatMinutesLabel} from "@/lib/booking/provisional-settings";
import type { MailMessage} from "@/lib/mail/send";

export type BookingMailInfo = {
bookingNumber: string | null;
customerName: string;
customerEmail: string;
/** 例: 2026-12-20 */
dayLabel: string;
/** 例: 20:00–22:00 */
timeLabel: string;
guests: number;
totalYen: number;
isEvent?: boolean;
eventTitle?: string | null;
};

const FOOTER = [
"",
"――――――――――――――――",
"sauna ENTO",
"東京都港区麻布十番1丁目11-10 Across10 4階（麻布十番駅 徒歩1分）",
"営業時間 8:00〜翌5:00",
].join("\n");

function bookingLines(info: BookingMailInfo): string[] {
const lines: string[] = [];
if (info.bookingNumber) lines.push(`予約番号：${info.bookingNumber}`);
if (info.isEvent && info.eventTitle) {
lines.push(`イベント：${info.eventTitle}`);
}
lines.push(`日時：${info.dayLabel} ${info.timeLabel}`);
lines.push(`人数：${info.guests}名様`);
lines.push(`金額：${formatYen(info.totalYen)}`);
return lines;
}

function formatDeadline(date: Date): string {
return new Intl.DateTimeFormat("ja-JP", {
timeZone: "Asia/Tokyo",
year: "numeric",
month: "long",
day: "numeric",
weekday: "short",
hour: "2-digit",
minute: "2-digit",
hour12: false,
}).format(date);
}

/** 仮予約受付（お客様向け）。決済案内と期限を含む。 */
export function provisionalBookingMail(
info: BookingMailInfo & { deadline: Date; paymentMinutes: number; payUrl: string | null},
): MailMessage {
const lines = [
`${info.customerName} 様`,
"",
"sauna ENTO の仮予約を受け付けました。",
"この時点ではまだ本予約ではありません。決済の確認が取れ次第、本予約となります。",
"",
...bookingLines(info),
`決済確認の期限：${formatDeadline(info.deadline)}（${formatMinutesLabel(info.paymentMinutes)}以内）`,
"",
];
if (info.payUrl) {
lines.push(
"下記のAirペイ決済ページからお支払いをお願いいたします。",
info.payUrl,
"",
"決済の際、備考欄がある場合は予約番号の入力にご協力ください。",
);
} else {
lines.push("お支払い方法は店舗から別途ご案内いたします。");
}
lines.push(
"",
"期限までに決済が確認できない場合、仮予約は自動で取り消されます。",
FOOTER,
);
return {
to: info.customerEmail,
subject: `仮予約を受け付けました${info.bookingNumber? `（${info.bookingNumber}）`: ""}`,
text: lines.join("\n"),
};
}

/** 予約確定（お客様向け）。店舗が決済を確認したとき。 */
export function confirmedBookingMail(info: BookingMailInfo): MailMessage {
const lines = [
`${info.customerName} 様`,
"",
"決済を確認し、ご予約が確定しました。ご来店をお待ちしております。",
"",
...bookingLines(info),
"",
"ご来店の際は、予約番号をお伝えください。",
FOOTER,
];
return {
to: info.customerEmail,
subject: `ご予約が確定しました${info.bookingNumber? `（${info.bookingNumber}）`: ""}`,
text: lines.join("\n"),
};
}

/** キャンセル通知（お客様向け）。 */
export function cancelledBookingMail(
info: BookingMailInfo & { reason?: "customer" | "store" | "expired"},
): MailMessage {
const reasonLine =
info.reason === "expired"
? "決済確認の期限を過ぎたため、仮予約を取り消しました。"
: "ご予約をキャンセルしました。";
const lines = [
`${info.customerName} 様`,
"",
reasonLine,
"",
...bookingLines(info),
"",
"またのご利用をお待ちしております。",
FOOTER,
];
return {
to: info.customerEmail,
subject: `ご予約のキャンセルについて${info.bookingNumber? `（${info.bookingNumber}）`: ""}`,
text: lines.join("\n"),
};
}

/** 来店前リマインド（お客様向け）。cron から前日に送信。 */
export function reminderBookingMail(info: BookingMailInfo): MailMessage {
const lines = [
`${info.customerName} 様`,
"",
"明日のご予約のリマインドです。",
"",
...bookingLines(info),
"",
"ご来店の際は、予約番号をお伝えください。お気をつけてお越しください。",
FOOTER,
];
return {
to: info.customerEmail,
subject: `明日のご予約について${info.bookingNumber? `（${info.bookingNumber}）`: ""}`,
text: lines.join("\n"),
};
}

/** 店舗への新規仮予約通知。 */
export function storeNewBookingMail(
info: BookingMailInfo & { deadline: Date},
storeAddress: string,
): MailMessage {
const lines = [
"新しい仮予約が入りました。Airペイの決済を確認したら、管理画面で本予約にしてください。",
"",
...bookingLines(info),
`お名前：${info.customerName} 様`,
`メール：${info.customerEmail}`,
`決済確認の期限：${formatDeadline(info.deadline)}`,
"",
"照合の際は予約番号をご利用ください。",
];
return {
to: storeAddress,
subject: `新規仮予約${info.bookingNumber? ` ${info.bookingNumber}`: ""} ${info.dayLabel} ${info.timeLabel}`,
text: lines.join("\n"),
};
}

/** 店舗への予約確定通知（オンライン決済完了時）。 */
export function storeConfirmedBookingMail(
info: BookingMailInfo,
storeAddress: string,
): MailMessage {
const lines = [
"オンライン決済が完了し、予約が確定しました。",
"",
...bookingLines(info),
`お名前：${info.customerName} 様`,
`メール：${info.customerEmail}`,
];
return {
to: storeAddress,
subject: `予約確定${info.bookingNumber? ` ${info.bookingNumber}`: ""} ${info.dayLabel} ${info.timeLabel}`,
text: lines.join("\n"),
};
}
