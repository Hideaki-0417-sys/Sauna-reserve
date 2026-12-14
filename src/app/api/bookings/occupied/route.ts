import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { BookingStatus } from "@/types/database";
import { fetchEventBlocks } from "@/lib/booking/event-blocks";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from || !to) {
    return NextResponse.json(
      { error: "from / to が必要です。" },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase が未設定です。" },
      { status: 503 },
    );
  }

  const { data, error } = await admin.rpc("list_occupied_slots", {
    p_from: from,
    p_to: to,
  });

  if (error) {
    // RPC 未適用時のフォールバック
    const { data: rows, error: qErr } = await admin
      .from("bookings")
      .select("start_at, occupied_until, status, hold_expires_at")
      .not("status", "in", '("cancelled","refunded")')
      .lt("start_at", to)
      .gt("occupied_until", from);

    if (qErr) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const now = Date.now();
    const occupied = (rows || [])
      .filter((r) => {
        if (r.status !== "pending_payment") return true;
        if (!r.hold_expires_at) return true;
        return new Date(r.hold_expires_at).getTime() > now;
      })
      .map((r) => ({
        startAt: r.start_at as string,
        occupiedUntil: r.occupied_until as string,
        status: r.status as BookingStatus,
      }));

    const blocks = await fetchEventBlocks(admin, new Date(from), new Date(to));
    return NextResponse.json({
      occupied: [
        ...occupied,
        ...blocks.map((b) => ({
          startAt: b.start.toISOString(),
          occupiedUntil: b.occupiedUntil.toISOString(),
          status: "confirmed" as BookingStatus,
        })),
      ],
    });
  }

  const occupied = (data || []).map(
    (r: {
      start_at: string;
      occupied_until: string;
      status: BookingStatus;
    }) => ({
      startAt: r.start_at,
      occupiedUntil: r.occupied_until,
      status: r.status,
    }),
  );

  const blocks = await fetchEventBlocks(admin, new Date(from), new Date(to));
  return NextResponse.json({
    occupied: [
      ...occupied,
      ...blocks.map((b) => ({
        startAt: b.start.toISOString(),
        occupiedUntil: b.occupiedUntil.toISOString(),
        status: "confirmed" as BookingStatus,
      })),
    ],
  });
}
