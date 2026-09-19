import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

/** 公開：メンテナンス状態の確認 */
export async function GET() {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { maintenance: false, message: null, error: "supabase_unconfigured" },
      { status: 200 },
    );
  }

  const { data, error } = await admin
    .from("facility_settings")
    .select("maintenance_mode, maintenance_message")
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (error) {
    // 列未作成
    if (error.message.includes("maintenance_")) {
      return NextResponse.json({
        maintenance: false,
        message: null,
        error: "migration_required",
      });
    }
    return NextResponse.json({
      maintenance: false,
      message: null,
      error: error.message,
    });
  }

  return NextResponse.json({
    maintenance: Boolean(data?.maintenance_mode),
    message: (data?.maintenance_message as string | null) || null,
  });
}
