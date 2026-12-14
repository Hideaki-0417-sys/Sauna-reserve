import type { SupabaseClient } from "@supabase/supabase-js";
import { listEventOccurrences } from "@/lib/booking/event-recurrence";

export type EventBlock = {
  title: string;
  start: Date;
  occupiedUntil: Date;
};

/** イベントの占有時間（分）。朝活は90分、その他は120分＋清掃30分。 */
function eventBlockMinutes(title: string): number {
  const session = title.includes("朝活") ? 90 : 120;
  return session + 30;
}

/**
 * 公開中のイベント開催時間を、通常予約を塞ぐブロックとして返す。
 * イベント中止（非公開）にすれば自動で通常予約に戻る。
 */
export async function fetchEventBlocks(
  admin: SupabaseClient,
  from: Date,
  to: Date,
): Promise<EventBlock[]> {
  const select =
    "title, booking_enabled, booking_start_at, booking_recurring, booking_recurrence_until, booking_recurrence_count, is_published";
  let { data, error } = await admin
    .from("posts")
    .select(select)
    .eq("booking_enabled", true)
    .eq("is_published", true);
  if (error && error.message.includes("booking_recurring")) {
    const fb = await admin
      .from("posts")
      .select("title, booking_enabled, booking_start_at, is_published")
      .eq("booking_enabled", true)
      .eq("is_published", true);
    data = (fb.data || []) as typeof data;
    error = fb.error;
  }
  if (error || !data) return [];

  const blocks: EventBlock[] = [];
  for (const post of data as Array<Record<string, unknown>>) {
    const title = String(post.title || "イベント");
    const minutes = eventBlockMinutes(title);
    const occurrences = listEventOccurrences({
      booking_start_at: (post.booking_start_at as string) || null,
      booking_recurring: (post.booking_recurring as boolean) || false,
      booking_recurrence_until:
        (post.booking_recurrence_until as string) || null,
      booking_recurrence_count:
        (post.booking_recurrence_count as number) || null,
    });
    for (const start of occurrences) {
      const occupiedUntil = new Date(start.getTime() + minutes * 60_000);
      if (start < to && occupiedUntil > from) {
        blocks.push({ title, start, occupiedUntil });
      }
    }
  }
  return blocks.sort((a, b) => a.start.getTime() - b.start.getTime());
}
