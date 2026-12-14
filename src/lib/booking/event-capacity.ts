import { createAdminClient } from "@/lib/supabase/admin";

type SeatRow = {
  guest_count: number | null;
  status: string;
  hold_expires_at: string | null;
  user_id: string | null;
  customer_email: string | null;
  start_at: string;
};

async function loadEventSeatRows(postId: string): Promise<SeatRow[]> {
  const admin = createAdminClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("bookings")
    .select("guest_count, status, hold_expires_at, user_id, customer_email, start_at")
    .eq("post_id", postId)
    .not("status", "in", '("cancelled","refunded")');

  if (error || !data) return [];
  return data as SeatRow[];
}

function rowSeats(
  row: SeatRow,
  now: number,
  excludeUserId?: string,
  excludeEmail?: string,
) {
  if (row.status === "pending_payment") {
    if (excludeUserId && row.user_id === excludeUserId) return 0;
    // ゲストはメールアドレス一致で自分の仮押さえを除外
    if (
      excludeEmail &&
      !row.user_id &&
      (row.customer_email || "").toLowerCase() === excludeEmail.toLowerCase()
    ) {
      return 0;
    }
  }
  if (row.status === "pending_payment") {
    if (
      !row.hold_expires_at ||
      new Date(row.hold_expires_at).getTime() <= now
    ) {
      return 0;
    }
  }
  return Number(row.guest_count) || 0;
}

/** イベント（post）の確定・仮押さえ人数合計。startAt を渡すとその開催回だけ。 */
export async function countEventBookedSeats(
  postId: string,
  excludeUserId?: string,
  startAt?: Date,
  excludeEmail?: string,
): Promise<number> {
  const rows = await loadEventSeatRows(postId);
  const now = Date.now();
  const target = startAt?.getTime();
  return rows.reduce((sum, row) => {
    if (target != null) {
      const at = new Date(row.start_at).getTime();
      if (Number.isNaN(at) || Math.abs(at - target) >= 60_000) return sum;
    }
    return sum + rowSeats(row, now, excludeUserId, excludeEmail);
  }, 0);
}

/** 開催回ごとの人数。公開ページで残席をまとめて出す。 */
export async function listEventSeatCounts(
  postId: string,
): Promise<{ startMs: number; seats: number }[]> {
  const rows = await loadEventSeatRows(postId);
  const now = Date.now();
  return rows
    .map((row) => ({
      startMs: new Date(row.start_at).getTime(),
      seats: rowSeats(row, now),
    }))
    .filter((row) => row.seats > 0 && !Number.isNaN(row.startMs));
}

export function seatsAt(
  counts: { startMs: number; seats: number }[],
  start: Date,
) {
  const target = start.getTime();
  return counts.reduce(
    (sum, row) =>
      Math.abs(row.startMs - target) < 60_000 ? sum + row.seats : sum,
    0,
  );
}
