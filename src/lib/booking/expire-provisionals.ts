import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
} from "@/lib/booking/shared";
import { tokyoDateKey } from "@/lib/booking/window";
import { sendMailQuietly } from "@/lib/mail/send";
import {
  cancelledBookingMail,
  reminderBookingMail,
  type BookingMailInfo,
} from "@/lib/mail/templates";

type BookingRow = {
  id: string;
  start_at: string;
  end_at: string;
  guest_count: number;
  customer_name: string;
  customer_email: string;
  total_amount_yen: number;
  booking_number?: string | null;
  post_id?: string | null;
  hold_kind?: string | null;
};

const SELECT_WITH_NUMBER =
  "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, booking_number, post_id, hold_kind";
const SELECT_BASE =
  "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, post_id, hold_kind";
const SELECT_MIN =
  "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen";

function toMailInfo(row: BookingRow): BookingMailInfo {
  return {
    bookingNumber: row.booking_number || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    dayLabel: formatBookingDateKey(row.start_at),
    timeLabel: formatBookingTimeLabel(row.start_at, row.end_at),
    guests: row.guest_count,
    totalYen: row.total_amount_yen,
    isEvent: Boolean(row.post_id),
  };
}

/** 列が無い環境でも動くよう、select を段階的に落として取得する。 */
async function selectBookings(
  admin: SupabaseClient,
  build: (select: string) => PromiseLike<{
    data: unknown;
    error: { message: string } | null;
  }>,
): Promise<BookingRow[]> {
  for (const select of [SELECT_WITH_NUMBER, SELECT_BASE, SELECT_MIN]) {
    const { data, error } = await build(select);
    if (!error) return (data || []) as BookingRow[];
    if (
      !error.message.includes("booking_number") &&
      !error.message.includes("post_id") &&
      !error.message.includes("hold_kind")
    ) {
      throw new Error(error.message);
    }
  }
  return [];
}

/**
 * 期限切れの仮押さえ・仮予約を自動解除する。
 * 仮予約（provisional）の解除時はお客様へキャンセルメールを送る。
 */
export async function expireProvisionals(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<{ expired: number; notified: number }> {
  const rows = await selectBookings(admin, (select) =>
    admin
      .from("bookings")
      .select(select)
      .eq("status", "pending_payment")
      .lt("hold_expires_at", now.toISOString()),
  );
  if (rows.length === 0) return { expired: 0, notified: 0 };

  const ids = rows.map((r) => r.id);
  const { error } = await admin
    .from("bookings")
    .update({
      status: "cancelled",
      hold_expires_at: null,
      updated_at: now.toISOString(),
    })
    .in("id", ids)
    .eq("status", "pending_payment");
  if (error) throw new Error(error.message);

  let notified = 0;
  for (const row of rows) {
    // 確認画面の短時間仮押さえ（checkout）にはメールを送らない。
    if (row.hold_kind === "checkout") continue;
    sendMailQuietly(
      cancelledBookingMail({ ...toMailInfo(row), reason: "expired" }),
    );
    notified += 1;
  }
  return { expired: rows.length, notified };
}

/**
 * 来店前日リマインド。明日（Asia/Tokyo）開始の本予約へ送り、
 * reminder_sent_at に送信済みを記録する（列が無い環境では送信のみ）。
 */
export async function sendReminders(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<{ reminded: number }> {
  const todayKey = tokyoDateKey(now);
  const tomorrowNoon = new Date(`${todayKey}T12:00:00+09:00`);
  tomorrowNoon.setTime(tomorrowNoon.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowKey = tokyoDateKey(tomorrowNoon);
  const fromIso = new Date(`${tomorrowKey}T00:00:00+09:00`).toISOString();
  const toIso = new Date(`${tomorrowKey}T23:59:59+09:00`).toISOString();

  let rows: BookingRow[] = [];
  let hasReminderColumn = true;
  try {
    rows = await selectBookings(admin, (select) =>
      admin
        .from("bookings")
        .select(select)
        .eq("status", "confirmed")
        .gte("start_at", fromIso)
        .lte("start_at", toIso)
        .is("reminder_sent_at", null),
    );
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes("reminder_sent_at")
    ) {
      hasReminderColumn = false;
      rows = await selectBookings(admin, (select) =>
        admin
          .from("bookings")
          .select(select)
          .eq("status", "confirmed")
          .gte("start_at", fromIso)
          .lte("start_at", toIso),
      );
    } else {
      throw err;
    }
  }

  for (const row of rows) {
    sendMailQuietly(reminderBookingMail(toMailInfo(row)));
  }

  if (hasReminderColumn && rows.length > 0) {
    const { error } = await admin
      .from("bookings")
      .update({ reminder_sent_at: now.toISOString() })
      .in(
        "id",
        rows.map((r) => r.id),
      );
    if (error && !error.message.includes("reminder_sent_at")) {
      console.error("[cron] reminder_sent_at update failed", error.message);
    }
  }

  return { reminded: rows.length };
}
