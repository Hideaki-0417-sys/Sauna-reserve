import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { formatPostDate } from "@/lib/posts";
import { listPublishedPosts } from "@/lib/posts-public";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const posts = await listPublishedPosts();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-28">
        <p className="text-[11px] tracking-[0.3em] text-[#c4a574]/80">
          JOURNAL
        </p>
        <h1 className="mt-3 font-serif text-4xl text-white">
          イベント・お知らせ
        </h1>
        {posts.length === 0 ? (
          <p className="mt-12 border border-white/10 px-5 py-10 text-center text-sm text-white/40">
            現在お知らせはありません。
          </p>
        ) : (
          <ul className="mt-12 divide-y divide-white/10 border-y border-white/10">
            {posts.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/events/${p.slug}`}
                  className="block py-8 transition hover:bg-white/[0.02]"
                >
                  <p className="text-xs text-white/40">
                    {formatPostDate(p.published_at)}
                    {p.booking_enabled ? (
                      <span className="ml-3 text-[#c4a574]">
                        予約可{p.booking_recurring ? " · 定期" : ""}
                      </span>
                    ) : null}
                  </p>
                  <h2 className="mt-2 font-serif text-2xl text-white">
                    {p.title}
                  </h2>
                  {p.excerpt ? (
                    <p className="mt-3 text-sm text-white/50">{p.excerpt}</p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
