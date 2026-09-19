import { createAdminClient } from "@/lib/supabase/admin";

export async function writeSystemLog(input: {
  actorId?: string | null;
  level?: string;
  category: string;
  message: string;
  meta?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  if (!admin) return;

  await admin.from("system_logs").insert({
    actor_id: input.actorId || null,
    level: input.level || "info",
    category: input.category,
    message: input.message,
    meta: input.meta || {},
  });
}
