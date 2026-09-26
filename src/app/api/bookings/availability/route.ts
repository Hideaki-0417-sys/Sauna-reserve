import { NextResponse } from "next/server";
import { addDays } from "date-fns";
import { fetchSlotMasters } from "@/lib/facility-public";
import { tokyoDateKey, tokyoToday } from "@/lib/booking/window";
import { createAdminClient } from "@/lib/supabase/admin";

/** 公開：未公開枠の一覧（顧客カレンダー用） */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const today = tokyoToday();
  const fromKey = from
    ? /^\d{4}-\d{2}-\d{2}$/.test(from)
      ? from
      : tokyoDateKey(new Date(from))
    : tokyoDateKey(today);
  const toKey = to
    ? /^\d{4}-\d{2}-\d{2}$/.test(to)
      ? to
      : tokyoDateKey(new Date(to))
    : tokyoDateKey(addDays(today, 21));

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ unpublished: [], masters: [] });
  }

  const masters = await fetchSlotMasters(admin, fromKey, toKey);
  const unpublished = masters
    .filter((m) => !m.is_published)
    .map((m) => ({
      slotDate: m.slot_date,
      startAt: m.start_at,
      startHm: m.start_hm,
      kind: m.start_at || m.start_hm ? ("slot" as const) : ("day" as const),
    }));

  return NextResponse.json({ unpublished, masters });
}
