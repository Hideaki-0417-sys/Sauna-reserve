import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";

const POSTS: Record<
  string,
  { title: string; date: string; body: string }
> = {
  "grand-opening": {
    title: "グランドオープンのお知らせ",
    date: "2026-09-01",
    body: "都会の静寂を独占する、個室プライベートサウナが開業します。\n\n完全予約制にてご案内いたします。CMS連携後は Supabase の posts テーブルから配信されます。",
  },
};

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = POSTS[slug];
  if (!post) notFound();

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
        <p className="mt-8 text-xs text-white/40">{post.date}</p>
        <h1 className="mt-3 font-serif text-4xl text-white">{post.title}</h1>
        <div className="mt-10 whitespace-pre-wrap text-sm leading-relaxed text-white/65">
          {post.body}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
