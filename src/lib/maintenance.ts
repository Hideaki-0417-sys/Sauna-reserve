import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

export async function getMaintenanceStatus(): Promise<{
  on: boolean;
  message: string | null;
}> {
  const client = createAdminClient() || (await createClient());
  if (!client) return { on: false, message: null };

  const { data, error } = await client
    .from("facility_settings")
    .select("maintenance_mode, maintenance_message")
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (error || !data) return { on: false, message: null };
  return {
    on: Boolean(data.maintenance_mode),
    message: (data.maintenance_message as string | null) || null,
  };
}
