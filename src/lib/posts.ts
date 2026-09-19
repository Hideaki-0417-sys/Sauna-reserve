import type { Post } from "@/types/database";

export type PostRow = Post & {
  is_published: boolean;
  published_at: string | null;
  cover_image_url: string | null;
  created_at?: string;
  updated_at?: string;
};

export function slugifyTitle(title: string) {
  const ascii = title
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (ascii.length >= 2) return ascii.slice(0, 80);
  return `post-${Date.now().toString(36)}`;
}

export function formatPostDate(iso: string | null | undefined) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}
