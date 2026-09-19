import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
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
      </main>
      <SiteFooter />
    </>
  );
}
