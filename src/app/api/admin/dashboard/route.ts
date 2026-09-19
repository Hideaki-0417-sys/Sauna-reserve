import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
} from "@/lib/booking/shared";

export async function GET(request: Request) {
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profile?.role !== "system_admin" &&
    profile?.role !== "facility_manager"
  ) {
    return NextResponse.json({ error: "権限がありません。" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (!from || !to) {
    return NextResponse.json({ error: "from / to が必要です。" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const fromIso = new Date(`${from}T00:00:00+09:00`).toISOString();
  const toIso = new Date(`${to}T23:59:59+09:00`).toISOString();

  const { data, error } = await admin
    .from("bookings")
    .select(
      "id, start_at, end_at, customer_name, guest_count, total_amount_yen, status",
    )
    .gte("start_at", fromIso)
    .lte("start_at", toIso)
    .not("status", "in", '("cancelled","refunded")')
    .order("start_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const bookings = (data || []).map((b) => ({
    id: b.id as string,
    date: formatBookingDateKey(b.start_at as string),
    time: formatBookingTimeLabel(b.start_at as string, b.end_at as string),
    name: b.customer_name as string,
    guests: b.guest_count as number,
    total: b.total_amount_yen as number,
    status: b.status as string,
  }));

  const confirmed = bookings.filter((b) => b.status === "confirmed" || b.status === "completed" || b.status === "pending_payment");
  const revenue = confirmed.reduce((s, b) => s + b.total, 0);
  const days =
    Math.max(
      1,
      Math.round(
        (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 86400000,
      ) + 1,
    );
  const capacity = days * 6;

  return NextResponse.json({
    bookings,
    stats: {
      count: confirmed.length,
      revenue,
      occupancy: Math.min(1, confirmed.length / capacity),
    },
  });
}
