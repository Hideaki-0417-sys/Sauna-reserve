import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { buildEventConfirmHref } from "@/lib/booking/event-checkout";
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

  const checkoutHref = buildEventConfirmHref(post);
  const canBook = Boolean(post.booking_enabled && checkoutHref);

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

        {post.booking_enabled ? (
          <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              ご予約
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              {post.booking_note?.trim() ||
                "このイベントの日時で予約枠を確保し、お支払い画面へ進みます。"}
            </p>
            {canBook && checkoutHref ? (
              <Link
                href={checkoutHref}
                className="mt-5 inline-flex items-center justify-center bg-[#c4a574] px-6 py-3 text-sm text-[#161410] transition hover:bg-[#d4b884]"
              >
                ログインして支払いに進む
              </Link>
            ) : (
              <p className="mt-4 text-xs text-amber-200/70">
                イベント日時が未設定のため、現在予約できません。
              </p>
            )}
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
