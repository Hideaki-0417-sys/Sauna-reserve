import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import {
  buildEventConfirmHref,
  formatEventPrice,
  toTokyoDate,
  toTokyoTime,
} from "@/lib/booking/event-checkout";
import { formatPostDate } from "@/lib/posts";
import { getPublishedPostBySlug } from "@/lib/posts-public";
import { DEFAULT_FACILITY } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const checkoutHref = buildEventConfirmHref(post);
  const showBooking = Boolean(post.booking_enabled);
  const eventDate = toTokyoDate(post.booking_start_at);
  const eventTime = toTokyoTime(post.booking_start_at);
  const eventPrice =
    post.booking_price_yen ?? DEFAULT_FACILITY.base_price_yen;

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
          <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              ご予約
            </p>
            <dl className="mt-4 space-y-2 text-sm text-white/75">
              {eventDate ? (
                <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
                  <dt className="text-white/45">日時</dt>
                  <dd>
                    {eventDate.replace(/-/g, "/")}
                    {eventTime ? ` ${eventTime}` : ""}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
                <dt className="text-white/45">料金</dt>
                <dd className="font-serif text-lg text-[#f7f3ec]">
                  {formatEventPrice(eventPrice)}
                </dd>
              </div>
              {post.booking_guests ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">人数</dt>
                  <dd>{post.booking_guests}名</dd>
                </div>
              ) : null}
            </dl>
            <p className="mt-4 text-sm leading-relaxed text-white/70">
              {post.booking_note?.trim() ||
                "このイベントの日時・料金でお支払い画面へ進みます。"}
            </p>
            {checkoutHref ? (
              <Link
                href={checkoutHref}
                className="mt-5 inline-flex items-center justify-center bg-[#c4a574] px-6 py-3 text-sm text-[#161410] transition hover:bg-[#d4b884]"
              >
                予約する
              </Link>
            ) : (
              <p className="mt-4 text-xs text-amber-200/70">
                イベント日時が未設定です。CMS で日付・時刻を保存すると「予約する」が表示されます。
              </p>
            )}
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
