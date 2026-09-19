import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { EventBookingCta } from "@/components/events/event-booking-cta";
import {
  buildEventConfirmHref,
  eventCapacity,
  toTokyoDate,
  toTokyoTime,
} from "@/lib/booking/event-checkout";
import { countEventBookedSeats } from "@/lib/booking/event-capacity";
import { formatPostDate } from "@/lib/posts";
import { getPublishedPostBySlug } from "@/lib/posts-public";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const showBooking = Boolean(post.booking_enabled);
  const eventDate = toTokyoDate(post.booking_start_at);
  const eventTime = toTokyoTime(post.booking_start_at);
  const capacity = eventCapacity(post);
  const booked = post.id ? await countEventBookedSeats(post.id) : 0;
  const remaining = Math.max(0, capacity - booked);
  const canBuild = Boolean(buildEventConfirmHref(post, 1));

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-6 pb-24 pt-28">
        <Link
          href="/events"
          className="text-xs tracking-widest text-[#c4a574] hover:underline"
        >
          ← 一覧
        </Link>
        <p className="mt-8 text-xs text-white/40">
          {formatPostDate(post.published_at)}
        </p>
        <h1 className="mt-3 font-serif text-4xl text-white">{post.title}</h1>
        {post.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.cover_image_url}
            alt=""
            className="mt-8 w-full border border-white/10 object-cover"
          />
        ) : null}
        <div className="mt-10 whitespace-pre-wrap text-sm leading-relaxed text-white/65">
          {post.body_markdown}
        </div>

        {showBooking ? (
          canBuild ? (
            <EventBookingCta
              post={{
                id: post.id,
                slug: post.slug,
                title: post.title,
                booking_enabled: post.booking_enabled,
                booking_start_at: post.booking_start_at,
                booking_guests: post.booking_guests,
                booking_price_yen: post.booking_price_yen,
              }}
              remaining={remaining}
              note={post.booking_note}
              eventDate={eventDate}
              eventTime={eventTime}
            />
          ) : (
            <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
              <p className="text-xs text-amber-200/70">
                イベント日時が未設定です。CMS で日付・時刻を保存すると予約できます。
              </p>
            </div>
          )
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
