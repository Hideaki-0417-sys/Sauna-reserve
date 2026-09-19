import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { slugifyTitle } from "@/lib/posts";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests, booking_price_yen, created_at, updated_at";

const SELECT_FALLBACK =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, created_at, updated_at";

function isMissingBookingCol(message: string) {
  return (
    message.includes("booking_enabled") ||
    message.includes("booking_note") ||
    message.includes("booking_start_at") ||
    message.includes("booking_guests") ||
    message.includes("booking_price_yen")
  );
}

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
    if (isMissingBookingCol(error.message)) {
      const fb = await admin
        .from("posts")
        .select(SELECT_FALLBACK)
        .order("updated_at", { ascending: false });
      if (fb.error) {
        return NextResponse.json({ error: fb.error.message }, { status: 500 });
      }
      return NextResponse.json({
        posts: fb.data || [],
        warning:
          "予約動線列が未作成です。20260919000003 / 20260919000004 のマイグレーションを実行してください。",
      });
    }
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
    booking_enabled?: boolean;
    booking_note?: string;
    booking_start_at?: string | null;
    booking_guests?: number;
    booking_price_yen?: number;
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

  const insertPayload: Record<string, unknown> = {
    title,
    slug,
    excerpt: (body.excerpt || "").trim() || null,
    body_markdown: body.body_markdown || "",
    cover_image_url: (body.cover_image_url || "").trim() || null,
    is_published: isPublished,
    published_at: isPublished ? new Date().toISOString() : null,
    created_by: auth.user.id,
    booking_enabled: Boolean(body.booking_enabled),
    booking_note: (body.booking_note || "").trim() || null,
    booking_start_at: body.booking_start_at || null,
    booking_guests: Math.max(1, Number(body.booking_guests) || 2),
    booking_price_yen: Math.max(0, Number(body.booking_price_yen) || 18000),
  };

  let { data, error } = await admin
    .from("posts")
    .insert(insertPayload)
    .select(SELECT)
    .single();

  if (error && isMissingBookingCol(error.message)) {
    delete insertPayload.booking_enabled;
    delete insertPayload.booking_note;
    delete insertPayload.booking_start_at;
    delete insertPayload.booking_guests;
    delete insertPayload.booking_price_yen;
    const fb = await admin
      .from("posts")
      .insert(insertPayload)
      .select(SELECT_FALLBACK)
      .single();
    data = fb.data as typeof data;
    error = fb.error;
  }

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
