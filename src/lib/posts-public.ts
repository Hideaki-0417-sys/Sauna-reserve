import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types/database";

const SELECT =
  "id, slug, title, excerpt, body_markdown, cover_image_url, is_published, published_at";

async function postsClient() {
  return createAdminClient() || (await createClient());
}

export async function listPublishedPosts(): Promise<Post[]> {
  const supabase = await postsClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("posts")
    .select(SELECT)
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error || !data) return [];
  return data as Post[];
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

  if (error || !data) return null;
  return data as Post;
}
