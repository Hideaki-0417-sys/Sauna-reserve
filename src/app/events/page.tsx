import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";

const DEMO_POSTS = [
  {
    slug: "grand-opening",
    title: "グランドオープンのお知らせ",
    excerpt: "Macachette Sauna がいよいよ開業します。完全予約制にてご案内いたします。",
    date: "2026-09-01",
  },
];

export default function EventsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-28">
        <p className="text-[11px] tracking-[0.3em] text-[#c4a574]/80">
          JOURNAL
        </p>
        <h1 className="mt-3 font-serif text-4xl text-white">イベント・お知らせ</h1>
        <ul className="mt-12 divide-y divide-white/10 border-y border-white/10">
          {DEMO_POSTS.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/events/${p.slug}`}
                className="block py-8 transition hover:bg-white/[0.02]"
              >
                <p className="text-xs text-white/40">{p.date}</p>
                <h2 className="mt-2 font-serif text-2xl text-white">{p.title}</h2>
                <p className="mt-3 text-sm text-white/50">{p.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
