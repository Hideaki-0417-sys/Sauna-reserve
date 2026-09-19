import { NextResponse } from "next/server";
import {
  buildEventConfirmHref,
  eventCapacity,
  eventUnitPrice,
} from "@/lib/booking/event-checkout";
import { countEventBookedSeats } from "@/lib/booking/event-capacity";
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
  const booked = post.id ? await countEventBookedSeats(post.id) : 0;
  const remaining = Math.max(0, capacity - booked);

  return NextResponse.json({
    slug: post.slug,
    title: post.title,
    booking_enabled: Boolean(post.booking_enabled),
    booking_note: post.booking_note || null,
    booking_start_at: post.booking_start_at || null,
    booking_guests: capacity,
    booking_price_yen: eventUnitPrice(post),
    capacity,
    booked,
    remaining,
    confirmHref: remaining > 0 ? buildEventConfirmHref(post, 1) : null,
  });
}
