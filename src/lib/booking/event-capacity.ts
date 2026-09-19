import { createAdminClient } from "@/lib/supabase/admin";

/** イベント（post）の確定・仮押さえ人数合計 */
export async function countEventBookedSeats(
  postId: string,
  excludeUserId?: string,
): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;

  const { data, error } = await admin
    .from("bookings")
    .select("guest_count, status, hold_expires_at, user_id")
    .eq("post_id", postId)
    .not("status", "in", '("cancelled","refunded")');

  if (error || !data) return 0;

  const now = Date.now();
  return data.reduce((sum, r) => {
    if (excludeUserId && r.user_id === excludeUserId && r.status === "pending_payment") {
      return sum;
    }
    if (r.status === "pending_payment") {
      if (
        !r.hold_expires_at ||
        new Date(r.hold_expires_at as string).getTime() <= now
      ) {
        return sum;
      }
    }
    return sum + (Number(r.guest_count) || 0);
  }, 0);
}
