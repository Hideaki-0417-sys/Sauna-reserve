import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at, booking_enabled, booking_note, booking_start_at, booking_guests";

async function postsClient() {
  return createAdminClient() || (await createClient());
}

function isMissingBookingCol(message: string) {
  return (
    message.includes("booking_enabled") ||
    message.includes("booking_note") ||
    message.includes("booking_start_at") ||
    message.includes("booking_guests")
  );
}

export async function listPublishedPosts(): Promise<Post[]> {
  const supabase = await postsClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("posts")
    .select(SELECT)
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error) {
    if (isMissingBookingCol(error.message)) {
      const fb = await supabase
        .from("posts")
        .select(
          "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at",
        )
        .eq("is_published", true)
        .order("published_at", { ascending: false });
      if (fb.error || !fb.data) return [];
      return fb.data as Post[];
    }
    return [];
  }
  return (data || []) as Post[];
}

export async function getPublishedPostBySlug(
  slug: string,
): Promise<Post | null> {
  const supabase = await postsClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("posts")
    .select(SELECT)
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error) {
    if (isMissingBookingCol(error.message)) {
      const fb = await supabase
        .from("posts")
        .select(
          "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at",
        )
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
      if (fb.error || !fb.data) return null;
      return fb.data as Post;
    }
    return null;
  }
  if (!data) return null;
  return data as Post;
}
