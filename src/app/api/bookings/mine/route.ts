import { NextResponse } from "next/server";
import { findAirpayLink, parseAirpayAmountLinks } from "@/lib/booking/airpay-links";
import { FACILITY_ID } from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
  mapDbStatus,
} from "@/lib/booking/shared";
import type { BookingStatus } from "@/types/database";

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("bookings")
    .select(
      "id, booking_number, start_at, end_at, guest_count, aroma_name, swim_type, status, total_amount_yen, options_amount_yen, hold_expires_at, hold_kind",
    )
    .eq("user_id", user.id)
    .order("start_at", { ascending: true });

  const rows = error?.message.includes("booking_number")
    ? (
        await admin
          .from("bookings")
          .select(
            "id, start_at, end_at, guest_count, aroma_name, swim_type, status, total_amount_yen, options_amount_yen, hold_expires_at, hold_kind",
          )
          .eq("user_id", user.id)
          .order("start_at", { ascending: true })
      ).data?.map((row) => ({ ...row, booking_number: null }))
    : error?.message.includes("hold_kind")
    ? (
        await admin
          .from("bookings")
          .select(
            "id, start_at, end_at, guest_count, aroma_name, swim_type, status, total_amount_yen, options_amount_yen, hold_expires_at",
          )
          .eq("user_id", user.id)
          .order("start_at", { ascending: true })
        ).data?.map((row) => ({ ...row, hold_kind: null, booking_number: null }))
      : data;

  const queryError =
    error?.message.includes("hold_kind") ||
    error?.message.includes("booking_number")
      ? null
      : error;
  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  const paySettings = await admin
    .from("facility_settings")
    .select("airpay_payment_links")
    .eq("id", FACILITY_ID)
    .maybeSingle();
  const links = parseAirpayAmountLinks(paySettings.data?.airpay_payment_links).links;

  const items = (rows || []).map((r) => {
    const status = mapDbStatus(
      r.status as BookingStatus,
      (r.hold_expires_at as string) || null,
      (r.hold_kind as string | null) || null,
    );
    const total = r.total_amount_yen as number;
    return {
      id: r.id as string,
      bookingNumber: (r.booking_number as string) || null,
      day: formatBookingDateKey(r.start_at as string),
      slot: formatBookingTimeLabel(r.start_at as string, r.end_at as string),
      guests: r.guest_count as number,
      aroma: (r.aroma_name as string) || "—",
      swim: (r.swim_type as string) || "bring",
      total,
      extra: r.options_amount_yen as number,
      status,
      holdExpiresAt: (r.hold_expires_at as string) || null,
      payUrl: status === "provisional" ? findAirpayLink(links, total) : null,
      createdAt: r.start_at as string,
    };
  });

  return NextResponse.json({ items });
}
