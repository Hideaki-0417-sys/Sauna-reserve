import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { formatPostDate } from "@/lib/posts";
import { listPublishedPosts } from "@/lib/posts-public";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const allPosts = await listPublishedPosts();
  const seenTitles = new Set<string>();
  const posts = allPosts.filter((post) => {
    if (!post.booking_enabled) return true;
    if (seenTitles.has(post.title)) return false;
    seenTitles.add(post.title);
    return true;
  });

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

        <section className="mt-12">
          <h2 className="font-serif text-2xl text-white">週間イベントスケジュール</h2>
          <p className="mt-2 text-sm text-white/50">営業時間 8:00〜翌5:00／定員6名・事前予約制。イベントのない時間は通常貸切でご利用いただけます。</p>
          <div className="mt-6 overflow-x-auto border border-white/10">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[#c4a574]">
                  <th className="px-4 py-3 font-normal">時間</th>
                  <th className="px-4 py-3 font-normal">月</th>
                  <th className="px-4 py-3 font-normal">火</th>
                  <th className="px-4 py-3 font-normal">水</th>
                  <th className="px-4 py-3 font-normal">木</th>
                  <th className="px-4 py-3 font-normal">金</th>
                  <th className="px-4 py-3 font-normal">土</th>
                  <th className="px-4 py-3 font-normal">日</th>
                </tr>
              </thead>
              <tbody className="text-white/80">
                <tr className="border-b border-white/10">
                  <td className="px-4 py-3 text-white/50">8:00–9:30</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">朝活サウナ会</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">朝活サウナ会</td>
                  <td className="px-4 py-3">朝活サウナ会</td>
                </tr>
                <tr className="border-b border-white/10">
                  <td className="px-4 py-3 text-white/50">10:00–12:00</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">カレー×サウナ交流会</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">カレー×サウナ交流会</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">週末カレー×サウナ会</td>
                  <td className="px-4 py-3">週末カレー×サウナ会</td>
                </tr>
                <tr className="border-b border-white/10">
                  <td className="px-4 py-3 text-white/50">15:00–17:00</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">経営者サウナ交流会</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">経営者サウナ交流会</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">—</td>
                </tr>
                <tr className="border-b border-white/10">
                  <td className="px-4 py-3 text-white/50">17:30–19:30</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">友達づくりサウナ会</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">—</td><td className="px-4 py-3">友達づくりサウナ会</td>
                  <td className="px-4 py-3">—</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-white/50">20:00–22:00</td>
                  <td className="px-4 py-3">MBTI交流会</td><td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">法人貸切</td><td className="px-4 py-3">MBTI交流会</td>
                  <td className="px-4 py-3">サウナ合コン</td><td className="px-4 py-3">サウナ合コン</td>
                  <td className="px-4 py-3">法人貸切</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-white/40">※ 法人貸切は20:00–22:30。イベントは前日判断で中止の場合があり、その時間は通常貸切として開放します。</p>
        </section>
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
                  {p.booking_enabled ? (
                    <span className="mt-5 inline-block bg-[#c4a574] px-6 py-2.5 text-sm font-medium text-black">
                      予約はこちら
                    </span>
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
