import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { slugifyTitle } from "@/lib/posts";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, created_at, updated_at";

export async function GET() {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("posts")
    .select(SELECT)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ posts: data || [] });
}

export async function POST(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    title?: string;
    slug?: string;
    excerpt?: string;
    body_markdown?: string;
    cover_image_url?: string;
    is_published?: boolean;
  };

  const title = (body.title || "").trim();
  if (!title) {
    return NextResponse.json({ error: "タイトルは必須です。" }, { status: 400 });
  }

  const slug = (body.slug || slugifyTitle(title)).trim();
  if (!slug) {
    return NextResponse.json({ error: "スラッグは必須です。" }, { status: 400 });
  }

  const isPublished = Boolean(body.is_published);
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("posts")
    .insert({
      title,
      slug,
      excerpt: (body.excerpt || "").trim() || null,
      body_markdown: body.body_markdown || "",
      cover_image_url: (body.cover_image_url || "").trim() || null,
      is_published: isPublished,
      published_at: isPublished ? new Date().toISOString() : null,
      created_by: auth.user.id,
    })
    .select(SELECT)
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "同じスラッグの投稿が既にあります。" },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ post: data });
}
