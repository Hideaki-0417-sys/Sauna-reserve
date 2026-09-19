import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export async function requireManager() {
  const supabase = await createClient();
  if (!supabase) return { error: "未設定", status: 503 as const };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です。", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role as UserRole | undefined;
  if (role !== "system_admin" && role !== "facility_manager") {
    return { error: "施設オーナー以上の権限が必要です。", status: 403 as const };
  }

  return { user, role };
}
