import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { writeSystemLog } from "@/lib/system-log";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FacilitySettings } from "@/types/database";

const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

const SELECT =
  "id, name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, cancel_policy_markdown, timezone, maintenance_mode, maintenance_message, updated_at";

const SELECT_FALLBACK =
  "id, name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, cancel_policy_markdown, timezone, updated_at";

function mapRow(row: Record<string, unknown>): FacilitySettings {
  return {
    id: row.id as string,
    name: row.name as string,
    tagline: (row.tagline as string | null) ?? null,
    open_time: String(row.open_time).slice(0, 5),
    close_time: String(row.close_time).slice(0, 5),
    slot_duration_minutes: row.slot_duration_minutes as number,
    cleaning_buffer_minutes: row.cleaning_buffer_minutes as number,
    base_price_yen: row.base_price_yen as number,
    base_guests: row.base_guests as number,
    extra_guest_price_yen: row.extra_guest_price_yen as number,
    cancel_policy_markdown: row.cancel_policy_markdown as string,
    timezone: row.timezone as string,
    maintenance_mode: Boolean(row.maintenance_mode),
    maintenance_message: (row.maintenance_message as string | null) ?? null,
  };
}

export async function GET() {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  let { data, error } = await admin
    .from("facility_settings")
    .select(SELECT)
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (error?.message.includes("maintenance_")) {
    const fb = await admin
      .from("facility_settings")
      .select(SELECT_FALLBACK)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = fb.data
      ? { ...fb.data, maintenance_mode: false, maintenance_message: null }
      : null;
    error = fb.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "施設設定が見つかりません。" }, { status: 404 });
  }

  return NextResponse.json({ settings: mapRow(data as Record<string, unknown>) });
}

export async function PUT(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as Partial<FacilitySettings> & {
    maintenance_mode?: boolean;
    maintenance_message?: string | null;
  };
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const updatePayload: Record<string, unknown> = {
    open_time: body.open_time,
    close_time: body.close_time,
    base_price_yen: body.base_price_yen,
    extra_guest_price_yen: body.extra_guest_price_yen,
    cancel_policy_markdown: body.cancel_policy_markdown,
    updated_at: new Date().toISOString(),
    updated_by: auth.user.id,
  };

  if (typeof body.maintenance_mode === "boolean") {
    updatePayload.maintenance_mode = body.maintenance_mode;
  }
  if (typeof body.maintenance_message === "string") {
    updatePayload.maintenance_message = body.maintenance_message.trim() || null;
  }

  let { data, error } = await admin
    .from("facility_settings")
    .update(updatePayload)
    .eq("id", FACILITY_ID)
    .select(SELECT)
    .single();

  if (error?.message.includes("maintenance_")) {
    if (body.maintenance_mode) {
      return NextResponse.json(
        {
          error:
            "メンテナンス列が未作成です。supabase/migrations/20260919000007_maintenance_mode.sql を実行してから再度保存してください。",
        },
        { status: 503 },
      );
    }
    delete updatePayload.maintenance_mode;
    delete updatePayload.maintenance_message;
    const fb = await admin
      .from("facility_settings")
      .update(updatePayload)
      .eq("id", FACILITY_ID)
      .select(SELECT_FALLBACK)
      .single();
    data = fb.data
      ? { ...fb.data, maintenance_mode: false, maintenance_message: null }
      : null;
    error = fb.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const settings = mapRow(data as Record<string, unknown>);

  await writeSystemLog({
    actorId: auth.user.id,
    category: "facility_settings",
    message: settings.maintenance_mode
      ? "メンテナンスモードを有効にしました"
      : "施設設定を更新しました",
    meta: { maintenance_mode: Boolean(settings.maintenance_mode) },
  });

  return NextResponse.json({ settings });
}
