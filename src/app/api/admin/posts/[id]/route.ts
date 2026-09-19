import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { slugifyTitle } from "@/lib/posts";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, created_at, updated_at";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    title?: string;
    slug?: string;
    excerpt?: string;
    body_markdown?: string;
    cover_image_url?: string;
    is_published?: boolean;
  };

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data: current, error: curErr } = await admin
    .from("posts")
    .select("is_published, published_at")
    .eq("id", id)
    .maybeSingle();

  if (curErr || !current) {
    return NextResponse.json({ error: "投稿が見つかりません。" }, { status: 404 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.title === "string") patch.title = body.title.trim();
  if (typeof body.slug === "string") {
    patch.slug = body.slug.trim() || slugifyTitle(String(patch.title || "post"));
  }
  if (typeof body.excerpt === "string") {
    patch.excerpt = body.excerpt.trim() || null;
  }
  if (typeof body.body_markdown === "string") {
    patch.body_markdown = body.body_markdown;
  }
  if (typeof body.cover_image_url === "string") {
    patch.cover_image_url = body.cover_image_url.trim() || null;
  }
  if (typeof body.is_published === "boolean") {
    patch.is_published = body.is_published;
    if (body.is_published && !current.published_at) {
      patch.published_at = new Date().toISOString();
    }
    if (!body.is_published) {
      // keep published_at history; only flip flag
    }
  }

  const { data, error } = await admin
    .from("posts")
    .update(patch)
    .eq("id", id)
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { error } = await admin.from("posts").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
