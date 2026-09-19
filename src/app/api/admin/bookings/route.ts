import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
  mapDbStatus,
  type BookingListItem,
} from "@/lib/booking/shared";
import type { BookingStatus } from "@/types/database";

type BookingRow = {
  id: string;
  start_at: string;
  end_at: string;
  guest_count: number;
  customer_name: string;
  status: BookingStatus;
  total_amount_yen: number;
  aroma_name: string | null;
  swim_type: string | null;
  visited: boolean | null;
  aroma_checked: boolean | null;
  swim_checked: boolean | null;
  notes: string | null;
  user_id: string | null;
  hold_expires_at: string | null;
};

function toItem(r: BookingRow): BookingListItem {
  const swim = r.swim_type === "bring" ? "bring" : "rental";
  return {
    id: r.id,
    date: formatBookingDateKey(r.start_at),
    time: formatBookingTimeLabel(r.start_at, r.end_at),
    name: r.customer_name,
    guests: r.guest_count,
    aroma: r.aroma_name || "—",
    swim,
    total: r.total_amount_yen,
    status: mapDbStatus(r.status, r.hold_expires_at),
    visited: Boolean(r.visited),
    aromaChecked: Boolean(r.aroma_checked),
    swimChecked: Boolean(r.swim_checked),
    memo: r.notes || "",
    startAt: r.start_at,
    userId: r.user_id,
  };
}

async function requireStaff() {
  const supabase = await createClient();
  if (!supabase) return { error: "未設定", status: 503 as const };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です。", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role;
  if (
    role !== "system_admin" &&
    role !== "facility_manager" &&
    role !== "system_user"
  ) {
    return { error: "権限がありません。", status: 403 as const };
  }

  return { user, role };
}

export async function GET() {
  const auth = await requireStaff();
  if ("error" in auth && auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const todayJst = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const fromIso = new Date(`${todayJst}T00:00:00+09:00`).toISOString();

  const { data, error } = await admin
    .from("bookings")
    .select(
      "id, start_at, end_at, guest_count, customer_name, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at",
    )
    .gte("start_at", fromIso)
    .order("start_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const bookings = ((data || []) as BookingRow[]).map(toItem);
  return NextResponse.json({ bookings });
}

export async function PATCH(request: Request) {
  const auth = await requireStaff();
  if ("error" in auth && auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    id?: string;
    visited?: boolean;
    aromaChecked?: boolean;
    swimChecked?: boolean;
    memo?: string;
  };

  if (!body.id) {
    return NextResponse.json({ error: "id が必要です。" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof body.visited === "boolean") patch.visited = body.visited;
  if (typeof body.aromaChecked === "boolean") patch.aroma_checked = body.aromaChecked;
  if (typeof body.swimChecked === "boolean") patch.swim_checked = body.swimChecked;
  if (typeof body.memo === "string") patch.notes = body.memo;

  const { data, error } = await admin
    .from("bookings")
    .update(patch)
    .eq("id", body.id)
    .select(
      "id, start_at, end_at, guest_count, customer_name, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at",
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ booking: toItem(data as BookingRow) });
}
