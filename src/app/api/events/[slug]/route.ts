import { NextResponse } from "next/server";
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
  return NextResponse.json({
    slug: post.slug,
    title: post.title,
    booking_enabled: Boolean(post.booking_enabled),
    booking_note: post.booking_note || null,
  });
}
