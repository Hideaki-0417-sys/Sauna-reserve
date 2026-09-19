import { NextResponse } from "next/server";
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
      "id, start_at, end_at, guest_count, aroma_name, swim_type, status, total_amount_yen, options_amount_yen, hold_expires_at",
    )
    .eq("user_id", user.id)
    .order("start_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items = (data || []).map((r) => ({
    id: r.id as string,
    day: formatBookingDateKey(r.start_at as string),
    slot: formatBookingTimeLabel(r.start_at as string, r.end_at as string),
    guests: r.guest_count as number,
    aroma: (r.aroma_name as string) || "—",
    swim: (r.swim_type as string) || "bring",
    total: r.total_amount_yen as number,
    extra: r.options_amount_yen as number,
    status: mapDbStatus(
      r.status as BookingStatus,
      (r.hold_expires_at as string) || null,
    ),
    createdAt: r.start_at as string,
  }));

  return NextResponse.json({ items });
}
