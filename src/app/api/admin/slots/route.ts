import { NextResponse } from "next/server";
import { addDays, format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchPublicFacility, FACILITY_ID } from "@/lib/facility-public";
import { generateDaySlots } from "@/lib/booking/slots";
import {
  tokyoToday,
  DEFAULT_BOOKING_HORIZON_DAYS,
} from "@/lib/booking/window";
import { writeSystemLog } from "@/lib/system-log";
import type { UserRole } from "@/types/database";

async function requireStaff() {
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
  if (
    role !== "system_admin" &&
    role !== "facility_manager" &&
    role !== "system_user"
  ) {
    return { error: "権限がありません。", status: 403 as const };
  }

  return { user, role };
}

/** GET ?from=YYYY-MM-DD&days=14 — day/slot publish state + generated slots */
export async function GET(request: Request) {
  const auth = await requireStaff();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const fromParam = searchParams.get("from");
  const days = Math.min(
    31,
    Math.max(1, Number(searchParams.get("days")) || 15),
  );

  const facility = await fetchPublicFacility(admin);
  const fromDay = fromParam
    ? new Date(
        Number(fromParam.slice(0, 4)),
        Number(fromParam.slice(5, 7)) - 1,
        Number(fromParam.slice(8, 10)),
      )
    : tokyoToday();
  const fromKey = format(fromDay, "yyyy-MM-dd");
  const toKey = format(addDays(fromDay, days - 1), "yyyy-MM-dd");

  const { data: masters, error } = await admin
    .from("slot_masters")
    .select("id, slot_date, start_at, is_published")
    .gte("slot_date", fromKey)
    .lte("slot_date", toKey);

  if (error && error.message.includes("slot_masters")) {
    return NextResponse.json(
      {
        error:
          "slot_masters テーブルが未作成です。supabase/migrations/20260925000000_booking_window_slots_instagram.sql を実行してください。",
        migrationRequired: true,
      },
      { status: 503 },
    );
  }
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const masterRows = (masters || []).map((r) => ({
    id: r.id as string,
    slot_date: String(r.slot_date).slice(0, 10),
    start_at: (r.start_at as string | null) ?? null,
    is_published: Boolean(r.is_published),
  }));

  const daysOut = Array.from({ length: days }, (_, i) => {
    const day = addDays(fromDay, i);
    const dayKey = format(day, "yyyy-MM-dd");
    const dayMaster = masterRows.find(
      (m) => m.slot_date === dayKey && m.start_at == null,
    );
    const slots = generateDaySlots(day, facility, []).map((slot) => {
      const startIso = slot.start.toISOString();
      const slotMaster = masterRows.find(
        (m) =>
          m.start_at != null &&
          Math.abs(new Date(m.start_at).getTime() - slot.start.getTime()) <
            60_000,
      );
      const dayPublished = dayMaster ? dayMaster.is_published : true;
      const slotPublished = slotMaster ? slotMaster.is_published : true;
      return {
        label: slot.label,
        startAt: startIso,
        endAt: slot.end.toISOString(),
        isPublished: dayPublished && slotPublished,
        dayPublished,
        slotPublished,
        masterId: slotMaster?.id ?? null,
      };
    });

    return {
      date: dayKey,
      isPublished: dayMaster ? dayMaster.is_published : true,
      dayMasterId: dayMaster?.id ?? null,
      slots,
    };
  });

  return NextResponse.json({
    from: fromKey,
    to: toKey,
    horizonDays: facility.booking_horizon_days ?? DEFAULT_BOOKING_HORIZON_DAYS,
    cutoffMinutes: facility.cutoff_minutes,
    days: daysOut,
  });
}

/**
 * PATCH body:
 * { kind: "day", slotDate: "YYYY-MM-DD", isPublished: boolean }
 * { kind: "slot", slotDate: "YYYY-MM-DD", startAt: iso, isPublished: boolean }
 */
export async function PATCH(request: Request) {
  const auth = await requireStaff();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const body = (await request.json()) as {
    kind?: "day" | "slot";
    slotDate?: string;
    startAt?: string;
    isPublished?: boolean;
  };

  if (
    !body.kind ||
    !body.slotDate ||
    typeof body.isPublished !== "boolean" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.slotDate)
  ) {
    return NextResponse.json({ error: "パラメータが不正です。" }, { status: 400 });
  }

  if (body.kind === "slot" && !body.startAt) {
    return NextResponse.json({ error: "startAt が必要です。" }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    slot_date: body.slotDate,
    start_at: body.kind === "day" ? null : body.startAt,
    is_published: body.isPublished,
    updated_at: nowIso,
    updated_by: auth.user.id,
  };

  // Upsert: find existing
  let existingQuery = admin
    .from("slot_masters")
    .select("id")
    .eq("slot_date", body.slotDate);

  if (body.kind === "day") {
    existingQuery = existingQuery.is("start_at", null);
  } else {
    existingQuery = existingQuery.eq("start_at", body.startAt!);
  }

  const { data: existing, error: findErr } = await existingQuery.maybeSingle();

  if (findErr && findErr.message.includes("slot_masters")) {
    return NextResponse.json(
      {
        error:
          "slot_masters テーブルが未作成です。マイグレーションを実行してください。",
      },
      { status: 503 },
    );
  }
  if (findErr) {
    return NextResponse.json({ error: findErr.message }, { status: 500 });
  }

  let row: { id: string; is_published: boolean } | null = null;

  if (existing?.id) {
    const { data, error } = await admin
      .from("slot_masters")
      .update({
        is_published: body.isPublished,
        updated_at: nowIso,
        updated_by: auth.user.id,
      })
      .eq("id", existing.id)
      .select("id, is_published")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    row = data;
  } else {
    // If publishing and no row existed, skip insert (default is published)
    if (body.isPublished) {
      return NextResponse.json({
        ok: true,
        master: null,
        isPublished: true,
      });
    }
    const { data, error } = await admin
      .from("slot_masters")
      .insert(payload)
      .select("id, is_published")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    row = data;
  }

  await writeSystemLog({
    actorId: auth.user.id,
    category: "slot_masters",
    message: body.isPublished
      ? `${body.kind === "day" ? "日" : "枠"}を公開しました`
      : `${body.kind === "day" ? "日" : "枠"}の受付を停止しました`,
    meta: {
      kind: body.kind,
      slotDate: body.slotDate,
      startAt: body.startAt ?? null,
      facilityId: FACILITY_ID,
    },
  });

  return NextResponse.json({
    ok: true,
    master: row,
    isPublished: body.isPublished,
  });
}
