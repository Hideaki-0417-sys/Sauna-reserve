import type { SupabaseClient } from "@supabase/supabase-js";
import type { MenuItem } from "@/types/database";

const SELECT_WITH_IMAGE =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, created_at, updated_at";

const SELECT_BASIC =
  "id, name, description, price_yen, category, is_active, sort_order, created_at, updated_at";

function normalize(rows: Record<string, unknown>[]): MenuItem[] {
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string | null) ?? null,
    price_yen: r.price_yen as number,
    category: r.category as "food" | "drink",
    is_active: r.is_active as boolean,
    sort_order: r.sort_order as number,
    image_url: (r.image_url as string | null | undefined) ?? null,
  }));
}

function isMissingImageUrlColumn(message: string) {
  return (
    message.includes("image_url") ||
    message.includes("schema cache") ||
    message.includes("does not exist")
  );
}

/** image_url 列が未適用でも一覧が壊れないようにする */
export async function fetchMenuItems(
  client: SupabaseClient,
  opts?: { activeOnly?: boolean },
): Promise<{ items: MenuItem[]; error?: string }> {
  let query = client
    .from("menu_items")
    .select(SELECT_WITH_IMAGE)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (opts?.activeOnly) {
    query = query.eq("is_active", true);
  }

  const first = await query;
  if (!first.error && first.data) {
    return { items: normalize(first.data as Record<string, unknown>[]) };
  }

  if (first.error && isMissingImageUrlColumn(first.error.message)) {
    let fallback = client
      .from("menu_items")
      .select(SELECT_BASIC)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (opts?.activeOnly) {
      fallback = fallback.eq("is_active", true);
    }
    const second = await fallback;
    if (second.error) {
      return { items: [], error: second.error.message };
    }
    return { items: normalize((second.data || []) as Record<string, unknown>[]) };
  }

  return { items: [], error: first.error?.message };
}

export async function insertMenuItem(
  client: SupabaseClient,
  row: {
    name: string;
    description: string | null;
    price_yen: number;
    category: "food" | "drink";
    is_active: boolean;
    sort_order: number;
    image_url?: string | null;
  },
): Promise<{ item?: MenuItem; error?: string }> {
  const withImage = await client
    .from("menu_items")
    .insert({
      name: row.name,
      description: row.description,
      price_yen: row.price_yen,
      category: row.category,
      is_active: row.is_active,
      sort_order: row.sort_order,
      image_url: row.image_url ?? null,
    })
    .select(SELECT_WITH_IMAGE)
    .single();

  if (!withImage.error && withImage.data) {
    return { item: normalize([withImage.data as Record<string, unknown>])[0] };
  }

  if (withImage.error && isMissingImageUrlColumn(withImage.error.message)) {
    const without = await client
      .from("menu_items")
      .insert({
        name: row.name,
        description: row.description,
        price_yen: row.price_yen,
        category: row.category,
        is_active: row.is_active,
        sort_order: row.sort_order,
      })
      .select(SELECT_BASIC)
      .single();

    if (without.error) {
      return { error: without.error.message };
    }
    return {
      item: normalize([without.data as Record<string, unknown>])[0],
      error:
        "メニューは保存されました。画像列が未作成のため、SQL（20260919000002_menu_image.sql）を実行すると画像を付けられます。",
    };
  }

  return { error: withImage.error?.message || "保存に失敗しました。" };
}
