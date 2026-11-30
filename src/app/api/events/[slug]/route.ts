import { NextResponse } from "next/server";
import {
  buildEventConfirmHref,
  eventCapacity,
  eventUnitPrice,
} from "@/lib/booking/event-checkout";
import { listEventSeatCounts, seatsAt } from "@/lib/booking/event-capacity";
import {
  formatOccurrenceLabel,
  recurrenceSummary,
  visibleEventOccurrences,
} from "@/lib/booking/event-recurrence";
import { getPublishedPostBySlug } from "@/lib/posts-public";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const capacity = eventCapacity(post);
  const counts = post.id ? await listEventSeatCounts(post.id) : [];
  const occurrences = visibleEventOccurrences(post).map(({ start, past }) => ({
    start: start.toISOString(),
    label: formatOccurrenceLabel(start),
    remaining: Math.max(0, capacity - seatsAt(counts, start)),
    past,
  }));
  const next = occurrences.find((item) => !item.past && item.remaining > 0);

  return NextResponse.json({
    slug: post.slug,
    title: post.title,
    booking_enabled: Boolean(post.booking_enabled),
    booking_note: post.booking_note || null,
    booking_start_at: post.booking_start_at || null,
    booking_guests: capacity,
    booking_price_yen: eventUnitPrice(post),
    booking_recurring: Boolean(post.booking_recurring),
    recurrenceLabel: recurrenceSummary(post),
    capacity,
    occurrences,
    remaining: next?.remaining ?? 0,
    confirmHref:
      next && occurrences.length === 1
        ? buildEventConfirmHref(post, 1, next.start)
        : null,
  });
}

