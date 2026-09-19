import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fetchMenuItems } from "@/lib/menu-db";
import type { MenuItem } from "@/types/database";

async function menuClient() {
  return createAdminClient() || (await createClient());
}

export async function listActiveMenuItems(): Promise<MenuItem[]> {
  const supabase = await menuClient();
  if (!supabase) return [];

  const { items } = await fetchMenuItems(supabase, { activeOnly: true });
  return items;
}
