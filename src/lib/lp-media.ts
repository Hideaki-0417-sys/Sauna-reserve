import { LP_SLOTS, type LpSlotId } from "@/lib/lp-slots";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LpMediaMap = Record<
  LpSlotId,
  { url: string; alt: string }
>;

export function defaultLpMediaMap(): LpMediaMap {
  return Object.fromEntries(
    LP_SLOTS.map((s) => [
      s.id,
      { url: s.defaultUrl, alt: s.defaultAlt },
    ]),
  ) as LpMediaMap;
}

export async function getLpMediaMap(): Promise<LpMediaMap> {
  const map = defaultLpMediaMap();
  const supabase = createAdminClient() || (await createClient());
  if (!supabase) return map;

  const { data } = await supabase
    .from("media_assets")
    .select("title, public_url, storage_path, alt_text, is_active")
    .in(
      "title",
      LP_SLOTS.map((s) => s.id),
    )
    .eq("is_active", true);

  for (const row of data || []) {
    const id = row.title as LpSlotId | null;
    if (!id || !(id in map)) continue;
    const url = (row.public_url || row.storage_path || "").trim();
    if (!url) continue;
    map[id] = {
      url,
      alt: (row.alt_text as string) || map[id].alt,
    };
  }

  return map;
}
