import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
} from "@/lib/booking/shared";
import { sendMailQuietly, storeMailAddress } from "@/lib/mail/send";
import { sendBookingCalendarInvite } from "@/lib/calendar/invite";
import {
  confirmedBookingMail,
  storeConfirmedBookingMail,
  type BookingMailInfo,
} from "@/lib/mail/templates";

type BookingRow = {
  id: string;
  start_at: string;
  end_at: string;
  guest_count: number;
  customer_name: string;
  customer_email: string | null;
  total_amount_yen: number;
  status: string;
  booking_number?: string | null;
  post_id?: string | null;
};

const SELECT_FULL =
  "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, status, booking_number, post_id";
const SELECT_MIN =
  "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, status";

function toMailInfo(row: BookingRow, eventTitle: string | null): BookingMailInfo {
  return {
    bookingNumber: row.booking_number || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email || "",
    dayLabel: formatBookingDateKey(row.start_at),
    timeLabel: formatBookingTimeLabel(row.start_at, row.end_at),
    guests: row.guest_count,
    totalYen: row.total_amount_yen,
    isEvent: Boolean(row.post_id),
    eventTitle,
  };
}

/**
 * 決済完了した予約を本予約（confirmed）にし、確定メール＋店舗通知を送る。
 * Webhook と支払い状態確認の両方から呼ばれるため冪等:
 * すでに confirmed ならメールを再送しない。
 * 仮押さえ期限切れで cancelled になっていても、入金済みなら確定させる。
 */
export async function confirmPaidBooking(
  admin: SupabaseClient,
  bookingId: string,
): Promise<{ ok: boolean; alreadyConfirmed: boolean; status: string | null }> {
  let res = await admin
    .from("bookings")
    .select(SELECT_FULL)
    .eq("id", bookingId)
    .maybeSingle();
  if (
    res.error &&
    (res.error.message.includes("booking_number") ||
      res.error.message.includes("post_id"))
  ) {
    res = await admin
      .from("bookings")
      .select(SELECT_MIN)
      .eq("id", bookingId)
      .maybeSingle();
  }
  if (res.error || !res.data) {
    return { ok: false, alreadyConfirmed: false, status: null };
  }
  const row = res.data as unknown as BookingRow;
  if (row.status === "confirmed" || row.status === "completed") {
    return { ok: true, alreadyConfirmed: true, status: row.status };
  }
  if (row.status === "refunded") {
    return { ok: false, alreadyConfirmed: false, status: row.status };
  }

  const patch: Record<string, unknown> = {
    status: "confirmed",
    hold_expires_at: null,
    hold_kind: null,
    updated_at: new Date().toISOString(),
  };
  // 遷移できた場合のみメールを送る（同時実行でも二重送信しない）。
  let updated = await admin
    .from("bookings")
    .update(patch)
    .eq("id", bookingId)
    .eq("status", row.status)
    .select("id")
    .maybeSingle();
  if (updated.error && updated.error.message.includes("hold_kind")) {
    delete patch.hold_kind;
    updated = await admin
      .from("bookings")
      .update(patch)
      .eq("id", bookingId)
      .eq("status", row.status)
      .select("id")
      .maybeSingle();
  }
  if (updated.error) {
    return { ok: false, alreadyConfirmed: false, status: row.status };
  }
  if (!updated.data) {
    // 他の処理が先に遷移させた。
    return { ok: true, alreadyConfirmed: true, status: "confirmed" };
  }

  let eventTitle: string | null = null;
  if (row.post_id) {
    const { data: post } = await admin
      .from("posts")
      .select("title")
      .eq("id", row.post_id)
      .maybeSingle();
    eventTitle = (post?.title as string) || null;
  }
  const mailInfo = toMailInfo(row, eventTitle);
  if (mailInfo.customerEmail) {
    sendMailQuietly(confirmedBookingMail(mailInfo));
  }
  const storeAddress = storeMailAddress();
  if (storeAddress) {
    sendMailQuietly(storeConfirmedBookingMail(mailInfo, storeAddress));
  }
  sendBookingCalendarInvite({
    bookingId: row.id,
    bookingNumber: row.booking_number || null,
    customerName: row.customer_name,
    guests: row.guest_count,
    totalYen: row.total_amount_yen,
    startAt: row.start_at,
    endAt: row.end_at,
    eventTitle,
  });
  return { ok: true, alreadyConfirmed: false, status: "confirmed" };
}
