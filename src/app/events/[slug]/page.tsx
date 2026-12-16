import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { EventBookingCta } from "@/components/events/event-booking-cta";
import { eventCapacity } from "@/lib/booking/event-checkout";
import {
  listEventSeatCounts,
  seatsAt,
} from "@/lib/booking/event-capacity";
import {
  formatOccurrenceLabel,
  recurrenceSummary,
  visibleEventOccurrences,
} from "@/lib/booking/event-recurrence";
import { formatPostDate } from "@/lib/posts";
import { getPublishedPostBySlug, listPublishedPosts } from "@/lib/posts-public";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const showBooking = Boolean(post.booking_enabled && post.booking_start_at);
  const capacity = eventCapacity(post);
  const siblings = post.booking_enabled
    ? (await listPublishedPosts()).filter(
        (item) => item.booking_enabled && item.title === post.title,
      )
    : [post];
  const occurrenceGroups = await Promise.all(
    siblings.map(async (sibling) => {
      const counts = sibling.id ? await listEventSeatCounts(sibling.id) : [];
      const siblingCapacity = eventCapacity(sibling);
      return visibleEventOccurrences(sibling).map(({ start, past }) => ({
        post: {
          id: sibling.id,
          slug: sibling.slug,
          title: sibling.title,
          booking_enabled: sibling.booking_enabled,
          booking_start_at: sibling.booking_start_at,
          booking_guests: sibling.booking_guests,
          booking_price_yen: sibling.booking_price_yen,
        },
        startIso: start.toISOString(),
        label: formatOccurrenceLabel(start),
        remaining: Math.max(0, siblingCapacity - seatsAt(counts, start)),
        past,
      }));
    }),
  );
  const occurrences = occurrenceGroups
    .flat()
    .sort((a, b) => a.startIso.localeCompare(b.startIso));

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
          occurrences.length > 0 ? (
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
              occurrences={occurrences}
              note={post.booking_note}
              recurrenceLabel={siblings.length > 1 ? "毎週開催（曜日を選べます）" : recurrenceSummary(post)}
            />
          ) : (
            <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
              <p className="text-sm text-amber-200/80">
                {post.booking_recurring
                  ? "今後の開催はありません。"
                  : "イベント日時が未設定です。CMS で日付・時刻を保存すると予約できます。"}
              </p>
            </div>
          )
        ) : post.booking_enabled ? (
          <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
            <p className="text-xs text-amber-200/70">
              イベント日時が未設定です。CMS で日付・時刻を保存すると予約できます。
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
