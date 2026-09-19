import { NextResponse } from "next/server";
import { rowToExperience } from "@/lib/options-map";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_EXPERIENCE_OPTIONS } from "@/lib/booking/experience-options";

export async function GET() {
  const client = createAdminClient() || (await createClient());
  if (!client) {
    return NextResponse.json({ options: DEFAULT_EXPERIENCE_OPTIONS });
  }

  const { data, error } = await client
    .from("options")
    .select("id, name, description, price_yen, category, is_active, sort_order, meta")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error || !data || data.length === 0) {
    if (error?.message.includes("meta")) {
      const fb = await client
        .from("options")
        .select("id, name, description, price_yen, category, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (fb.data && fb.data.length > 0) {
        return NextResponse.json({
          options: fb.data.map((r) => rowToExperience({ ...r, meta: {} })),
        });
      }
    }
    return NextResponse.json({ options: DEFAULT_EXPERIENCE_OPTIONS });
  }

  return NextResponse.json({
    options: data.map((r) =>
      rowToExperience(r as Parameters<typeof rowToExperience>[0]),
    ),
  });
}
