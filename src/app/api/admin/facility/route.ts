import { NextResponse } from "next/server";
import { parseAirpayAmountLinks } from "@/lib/booking/airpay-links";
import { DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS } from "@/lib/booking/business-days";
import {
  clampHoldMinutes,
  clampPaymentMinutes,
  DEFAULT_PROVISIONAL_HOLD_MINUTES,
  DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
} from "@/lib/booking/provisional-settings";
import { requireManager } from "@/lib/auth/require-manager";
import { FACILITY_ID } from "@/lib/facility-public";
import {
  DEFAULT_BOOKING_HORIZON_DAYS,
  DEFAULT_CUTOFF_MINUTES,
} from "@/lib/booking/window";
import { writeSystemLog } from "@/lib/system-log";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FacilitySettings } from "@/types/database";

const SELECT_PAY =
  "id, name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, cancel_policy_markdown, timezone, maintenance_mode, maintenance_message, booking_horizon_days, cutoff_minutes, instagram_url, payment_confirm_business_days, airpay_payment_links, provisional_hold_minutes, provisional_payment_minutes, updated_at";

const SELECT_PAY_LEGACY =
  "id, name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, cancel_policy_markdown, timezone, maintenance_mode, maintenance_message, booking_horizon_days, cutoff_minutes, instagram_url, payment_confirm_business_days, airpay_payment_links, updated_at";

const SELECT =
  "id, name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, cancel_policy_markdown, timezone, maintenance_mode, maintenance_message, booking_horizon_days, cutoff_minutes, instagram_url, updated_at";

const SELECT_MAINT =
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
    booking_horizon_days:
      Number(row.booking_horizon_days) || DEFAULT_BOOKING_HORIZON_DAYS,
    cutoff_minutes: Number(row.cutoff_minutes) || DEFAULT_CUTOFF_MINUTES,
    instagram_url: (row.instagram_url as string | null) ?? null,
    payment_confirm_business_days:
      Number(row.payment_confirm_business_days) ||
      DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS,
    airpay_payment_links: parseAirpayAmountLinks(row.airpay_payment_links).links,
    provisional_hold_minutes: clampHoldMinutes(row.provisional_hold_minutes),
    provisional_payment_minutes: clampPaymentMinutes(
      row.provisional_payment_minutes,
    ),
  };
}

function withDefaults(row: Record<string, unknown>): Record<string, unknown> {
  return {
    ...row,
    maintenance_mode: row.maintenance_mode ?? false,
    maintenance_message: row.maintenance_message ?? null,
    booking_horizon_days:
      row.booking_horizon_days ?? DEFAULT_BOOKING_HORIZON_DAYS,
    cutoff_minutes: row.cutoff_minutes ?? DEFAULT_CUTOFF_MINUTES,
    instagram_url: row.instagram_url ?? null,
    payment_confirm_business_days:
      row.payment_confirm_business_days ?? DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS,
    airpay_payment_links: row.airpay_payment_links ?? [],
    provisional_hold_minutes:
      row.provisional_hold_minutes ?? DEFAULT_PROVISIONAL_HOLD_MINUTES,
    provisional_payment_minutes:
      row.provisional_payment_minutes ?? DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
  };
}

async function loadFacility(admin: NonNullable<ReturnType<typeof createAdminClient>>) {
  let { data, error } = await admin
    .from("facility_settings")
    .select(SELECT_PAY)
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (
    error &&
    (error.message.includes("provisional_hold_minutes") ||
      error.message.includes("provisional_payment_minutes"))
  ) {
    const legacy = await admin
      .from("facility_settings")
      .select(SELECT_PAY_LEGACY)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = (legacy.data
      ? withDefaults(legacy.data as Record<string, unknown>)
      : null) as typeof data;
    error = legacy.error;
  }

  if (
    error &&
    (error.message.includes("payment_confirm_business_days") ||
      error.message.includes("airpay_payment_links"))
  ) {
    const mid = await admin
      .from("facility_settings")
      .select(SELECT)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = (mid.data
      ? withDefaults(mid.data as Record<string, unknown>)
      : null) as typeof data;
    error = mid.error;
  }

  if (
    error &&
    (error.message.includes("booking_horizon") ||
      error.message.includes("cutoff_minutes") ||
      error.message.includes("instagram_url"))
  ) {
    const fb = await admin
      .from("facility_settings")
      .select(SELECT_MAINT)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = (fb.data
      ? withDefaults(fb.data as Record<string, unknown>)
      : null) as typeof data;
    error = fb.error;
  }

  if (error?.message.includes("maintenance_")) {
    const fb = await admin
      .from("facility_settings")
      .select(SELECT_FALLBACK)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = (fb.data
      ? withDefaults(fb.data as Record<string, unknown>)
      : null) as typeof data;
    error = fb.error;
  }

  return { data, error };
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

  const { data, error } = await loadFacility(admin);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "施設設定が見つかりません。" }, { status: 404 });
  }

  return NextResponse.json({
    settings: mapRow(withDefaults(data as Record<string, unknown>)),
  });
}

export async function PUT(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as Partial<FacilitySettings>;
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
  if (typeof body.booking_horizon_days === "number") {
    updatePayload.booking_horizon_days = Math.max(
      0,
      Math.min(90, Math.floor(body.booking_horizon_days)),
    );
  }
  if (typeof body.cutoff_minutes === "number") {
    updatePayload.cutoff_minutes = Math.max(
      0,
      Math.min(180, Math.floor(body.cutoff_minutes)),
    );
  }
  if (typeof body.instagram_url === "string") {
    const url = body.instagram_url.trim();
    updatePayload.instagram_url = url || null;
  }
  if (typeof body.payment_confirm_business_days === "number") {
    updatePayload.payment_confirm_business_days = Math.max(
      1,
      Math.min(14, Math.floor(body.payment_confirm_business_days)),
    );
  }
  if (typeof body.provisional_hold_minutes === "number") {
    updatePayload.provisional_hold_minutes = clampHoldMinutes(
      body.provisional_hold_minutes,
    );
  }
  if (typeof body.provisional_payment_minutes === "number") {
    updatePayload.provisional_payment_minutes = clampPaymentMinutes(
      body.provisional_payment_minutes,
    );
  }
  if (body.airpay_payment_links !== undefined) {
    const parsed = parseAirpayAmountLinks(body.airpay_payment_links);
    if (parsed.error) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    updatePayload.airpay_payment_links = parsed.links;
  }

  let { data, error } = await admin
    .from("facility_settings")
    .update(updatePayload)
    .eq("id", FACILITY_ID)
    .select(SELECT_PAY)
    .single();

  if (
    error &&
    (error.message.includes("provisional_hold_minutes") ||
      error.message.includes("provisional_payment_minutes"))
  ) {
    // 分単位の列が未作成の間は、その2項目だけ保存せず他を保存する。
    // ただしユーザーが初期値から変更していた場合は migration 適用を案内する。
    const wantsChange =
      (body.provisional_hold_minutes != null &&
        clampHoldMinutes(body.provisional_hold_minutes) !==
          DEFAULT_PROVISIONAL_HOLD_MINUTES) ||
      (body.provisional_payment_minutes != null &&
        clampPaymentMinutes(body.provisional_payment_minutes) !==
          DEFAULT_PROVISIONAL_PAYMENT_MINUTES);
    if (wantsChange) {
      return NextResponse.json(
        {
          error:
            "分単位の期限列が未作成です。supabase/migrations/20261213000000_phase01_ento.sql を実行してください。",
        },
        { status: 503 },
      );
    }
    delete updatePayload.provisional_hold_minutes;
    delete updatePayload.provisional_payment_minutes;
    const legacy = await admin
      .from("facility_settings")
      .update(updatePayload)
      .eq("id", FACILITY_ID)
      .select(SELECT_PAY_LEGACY)
      .single();
    data = (legacy.data
      ? withDefaults(legacy.data as Record<string, unknown>)
      : null) as typeof data;
    error = legacy.error;
  }

  if (
    error &&
    (error.message.includes("payment_confirm_business_days") ||
      error.message.includes("airpay_payment_links"))
  ) {
    if (
      body.payment_confirm_business_days != null ||
      body.airpay_payment_links != null
    ) {
      return NextResponse.json(
        {
          error:
            "仮予約の列が未作成です。supabase/migrations/20261201000001_airpay_provisional.sql を実行してください。",
        },
        { status: 503 },
      );
    }
    delete updatePayload.payment_confirm_business_days;
    delete updatePayload.airpay_payment_links;
    const mid = await admin
      .from("facility_settings")
      .update(updatePayload)
      .eq("id", FACILITY_ID)
      .select(SELECT)
      .single();
    data = mid.data as typeof data;
    error = mid.error;
  }

  if (
    error &&
    (error.message.includes("booking_horizon") ||
      error.message.includes("cutoff_minutes") ||
      error.message.includes("instagram_url"))
  ) {
    const missing: string[] = [];
    if (error.message.includes("booking_horizon")) missing.push("booking_horizon_days");
    if (error.message.includes("cutoff_minutes")) missing.push("cutoff_minutes");
    if (error.message.includes("instagram_url")) missing.push("instagram_url");
    if (
      body.booking_horizon_days != null ||
      body.cutoff_minutes != null ||
      body.instagram_url != null
    ) {
      return NextResponse.json(
        {
          error: `列が未作成です（${missing.join(", ")}）。supabase/migrations/20260925000000_booking_window_slots_instagram.sql を実行してください。`,
        },
        { status: 503 },
      );
    }
    delete updatePayload.booking_horizon_days;
    delete updatePayload.cutoff_minutes;
    delete updatePayload.instagram_url;
    const fb = await admin
      .from("facility_settings")
      .update(updatePayload)
      .eq("id", FACILITY_ID)
      .select(SELECT_MAINT)
      .single();
    data = (fb.data
      ? withDefaults(fb.data as Record<string, unknown>)
      : null) as typeof data;
    error = fb.error;
  }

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
    data = (fb.data
      ? withDefaults(fb.data as Record<string, unknown>)
      : null) as typeof data;
    error = fb.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const settings = mapRow(withDefaults(data as Record<string, unknown>));

  await writeSystemLog({
    actorId: auth.user.id,
    category: "facility_settings",
    message: settings.maintenance_mode
      ? "メンテナンスモードを有効にしました"
      : "施設設定を更新しました",
    meta: {
      maintenance_mode: Boolean(settings.maintenance_mode),
      cutoff_minutes: settings.cutoff_minutes,
      booking_horizon_days: settings.booking_horizon_days,
    },
  });

  return NextResponse.json({ settings });
}
