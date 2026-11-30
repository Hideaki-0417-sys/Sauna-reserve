import { NextResponse } from "next/server";
import {
  isMissingRecurrenceColumn,
  resolveRecurrenceFields,
} from "@/lib/booking/event-recurrence";
import { requireManager } from "@/lib/auth/require-manager";
import { slugifyTitle } from "@/lib/posts";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT_RECURRENCE =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests, booking_price_yen, booking_recurring, booking_recurrence_until, booking_recurrence_count, created_at, updated_at";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests, booking_price_yen, created_at, updated_at";

const RECURRENCE_SQL =
  "定期開催の列が未作成です。supabase/migrations/20261201000000_event_recurrence.sql を実行してください。";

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
    booking_enabled?: boolean;
    booking_note?: string;
    booking_start_at?: string | null;
    booking_guests?: number;
    booking_price_yen?: number;
    booking_recurring?: boolean;
    booking_recurrence_until?: string | null;
    booking_recurrence_count?: number | null;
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
  }
  if (typeof body.booking_enabled === "boolean") {
    patch.booking_enabled = body.booking_enabled;
  }
  if (typeof body.booking_note === "string") {
    patch.booking_note = body.booking_note.trim() || null;
  }
  if (body.booking_start_at !== undefined) {
    patch.booking_start_at = body.booking_start_at || null;
  }
  if (typeof body.booking_guests === "number") {
    patch.booking_guests = Math.max(1, body.booking_guests);
  }
  if (typeof body.booking_price_yen === "number") {
    patch.booking_price_yen = Math.max(0, body.booking_price_yen);
  }
  if (
    typeof body.booking_recurring === "boolean" ||
    body.booking_recurrence_until !== undefined ||
    body.booking_recurrence_count !== undefined
  ) {
    const recurrence = resolveRecurrenceFields({
      bookingEnabled: Boolean(body.booking_enabled),
      bookingStartAt: body.booking_start_at || null,
      recurring: Boolean(body.booking_recurring),
      until: body.booking_recurrence_until || null,
      count:
        body.booking_recurrence_count == null
          ? null
          : Number(body.booking_recurrence_count),
    });
    if ("error" in recurrence) {
      return NextResponse.json({ error: recurrence.error }, { status: 400 });
    }
    Object.assign(patch, recurrence);
  }

  let { data, error } = await admin
    .from("posts")
    .update(patch)
    .eq("id", id)
    .select(SELECT_RECURRENCE)
    .single();

  if (error && isMissingRecurrenceColumn(error.message)) {
    if (patch.booking_recurring) {
      return NextResponse.json({ error: RECURRENCE_SQL }, { status: 400 });
    }
    delete patch.booking_recurring;
    delete patch.booking_recurrence_until;
    delete patch.booking_recurrence_count;
    const mid = await admin
      .from("posts")
      .update(patch)
      .eq("id", id)
      .select(SELECT)
      .single();
    data = mid.data as typeof data;
    error = mid.error;
  }

  if (error && isMissingBookingCol(error.message)) {
    delete patch.booking_enabled;
    delete patch.booking_note;
    delete patch.booking_start_at;
    delete patch.booking_guests;
    delete patch.booking_price_yen;
    delete patch.booking_recurring;
    delete patch.booking_recurrence_until;
    delete patch.booking_recurrence_count;
    const fb = await admin
      .from("posts")
      .update(patch)
      .eq("id", id)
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
