import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  bookingCalendarEvent,
  buildFeedIcs,
  type CalendarEventInput,
} from "@/lib/calendar/ics";
import { listEventOccurrences } from "@/lib/booking/event-recurrence";

/** イベント開催時間（分）。朝活90分、その他120分。 */
function eventSessionMinutes(title: string): number {
  return title.includes("朝活") ? 90 : 120;
}

/**
 * Googleカレンダー購読用iCalフィード。
 * 通常予約（確定・仮予約）とイベント開催をまとめて返す。
 * CALENDAR_FEED_TOKEN 未設定時は無効（404）。購読URLは
 * /api/calendar/feed?token=<CALENDAR_FEED_TOKEN>
 */
export async function GET(request: Request) {
  const token = (process.env.CALENDAR_FEED_TOKEN || "").trim();
  const given = new URL(request.url).searchParams.get("token") || "";
  if (!token || given !== token) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "unconfigured" }, { status: 503 });
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const events: CalendarEventInput[] = [];

  const { data: bookings } = await admin
    .from("bookings")
    .select(
      "id, start_at, end_at, guest_count, customer_name, total_amount_yen, status, booking_number, post_id",
    )
    .gte("start_at", since)
    .in("status", ["confirmed", "pending_payment", "completed"])
    .order("start_at", { ascending: true })
    .limit(500);

  const postIds = [
    ...new Set(
      (bookings || [])
        .map((b) => b.post_id as string | null)
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const postTitles = new Map<string, string>();
  if (postIds.length > 0) {
    const { data: posts } = await admin
      .from("posts")
      .select("id, title")
      .in("id", postIds);
    for (const post of posts || []) {
      postTitles.set(post.id as string, post.title as string);
    }
  }

  for (const b of bookings || []) {
    const event = bookingCalendarEvent({
      bookingId: b.id as string,
      bookingNumber: (b.booking_number as string) || null,
      customerName: b.customer_name as string,
      guests: Number(b.guest_count) || 1,
      totalYen: Number(b.total_amount_yen) || 0,
      startAt: b.start_at as string,
      endAt: b.end_at as string,
      eventTitle: b.post_id ? postTitles.get(b.post_id as string) || null : null,
    });
    if (b.status === "pending_payment") {
      event.title = `【仮予約】${event.title}`;
    }
    events.push(event);
  }

  const { data: posts } = await admin
    .from("posts")
    .select(
      "id, title, booking_enabled, booking_start_at, booking_recurring, booking_recurrence_until, booking_recurrence_count, is_published",
    )
    .eq("booking_enabled", true)
    .eq("is_published", true);
  for (const post of posts || []) {
    const minutes = eventSessionMinutes(post.title as string);
    for (const start of listEventOccurrences(post)) {
      if (start.getTime() < Date.now() - 7 * 24 * 60 * 60 * 1000) continue;
      events.push({
        uid: `event-${post.id}-${start.getTime()}@sauna-ento`,
        title: `【イベント開催】${post.title as string}`,
        startAt: start,
        endAt: new Date(start.getTime() + minutes * 60 * 1000),
        description:
          "管理画面：https://sauna-reserve-gold.vercel.app/admin/bookings",
      });
    }
  }

  return new Response(buildFeedIcs(events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, max-age=300",
    },
  });
}
