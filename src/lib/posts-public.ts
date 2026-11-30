import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

const SELECT_RECURRENCE =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests, booking_price_yen, booking_recurring, booking_recurrence_until, booking_recurrence_count";

const SELECT_FULL =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests, booking_price_yen";

const SELECT_BOOKING_FLAG =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests";

const SELECT_BASIC =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at";

async function postsClient() {
  return createAdminClient() || (await createClient());
}

function asPosts(data: unknown): Post[] {
  return (data || []) as Post[];
}

async function selectPublished(
  supabase: NonNullable<Awaited<ReturnType<typeof postsClient>>>,
  slug?: string,
): Promise<Post[]> {
  const run = async (cols: string) => {
    let q = supabase
      .from("posts")
      .select(cols)
      .eq("is_published", true)
      .order("published_at", { ascending: false });
    if (slug) q = q.eq("slug", slug);
    return q;
  };

  const recurring = await run(SELECT_RECURRENCE);
  if (!recurring.error && recurring.data) return asPosts(recurring.data);

  const full = await run(SELECT_FULL);
  if (!full.error && full.data) return asPosts(full.data);

  // booking_start_at 未作成でも booking_enabled は残す（ボタン消失防止）
  const mid = await run(SELECT_BOOKING_FLAG);
  if (!mid.error && mid.data) return asPosts(mid.data);

  const basic = await run(SELECT_BASIC);
  if (!basic.error && basic.data) return asPosts(basic.data);
  return [];
}

export async function listPublishedPosts(): Promise<Post[]> {
  const supabase = await postsClient();
  if (!supabase) return [];
  return selectPublished(supabase);
}

export async function getPublishedPostBySlug(
  slug: string,
): Promise<Post | null> {
  const supabase = await postsClient();
  if (!supabase) return null;
  const rows = await selectPublished(supabase, slug);
  return rows[0] || null;
}

/** 予約導線付きのお知らせ（CMSイベント一覧用） */
export async function listBookableEventPosts(): Promise<Post[]> {
  const supabase = await postsClient();
  if (!supabase) return [];

  const trySelect = async (cols: string) => {
    const { data, error } = await supabase
      .from("posts")
      .select(cols)
      .eq("booking_enabled", true)
      .order("published_at", { ascending: false });
    if (error) return null;
    return asPosts(data);
  };

  return (
    (await trySelect(SELECT_RECURRENCE)) ||
    (await trySelect(SELECT_FULL)) ||
    (await trySelect(SELECT_BOOKING_FLAG)) ||
    []
  );
}
