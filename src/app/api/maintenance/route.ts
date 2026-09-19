import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

/** 公開：メンテナンス状態の確認（ミドルウェア / 画面用） */
export async function GET() {
  const client = createAdminClient() || (await createClient());
  if (!client) {
    return NextResponse.json({
      maintenance: false,
      message: null,
    });
  }

  const { data, error } = await client
    .from("facility_settings")
    .select("maintenance_mode, maintenance_message")
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ maintenance: false, message: null });
  }

  return NextResponse.json({
    maintenance: Boolean(data.maintenance_mode),
    message: (data.maintenance_message as string | null) || null,
  });
}
