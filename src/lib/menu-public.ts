import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { MenuItem } from "@/types/database";

async function menuClient() {
  return createAdminClient() || (await createClient());
}

export async function listActiveMenuItems(): Promise<MenuItem[]> {
  const supabase = await menuClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("menu_items")
    .select(
      "id, name, description, price_yen, category, is_active, sort_order, image_url",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error || !data) return [];
  return data as MenuItem[];
}
