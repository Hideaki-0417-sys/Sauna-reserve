import { NextResponse } from "next/server";
import { addDays, format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  fetchPublicFacility,
  FACILITY_ID,
  isDayMaster,
  masterMatchesSlot,
  type SlotMasterRow,
} from "@/lib/facility-public";
import {
  generateDaySlotsForDateKey,
  tokyoHmFromDate,
  tokyoWallDate,
} from "@/lib/booking/slots";
import {
  tokyoToday,
  tokyoDateKey,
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

async function loadMasters(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  fromKey: string,
  toKey: string,
): Promise<{ rows: SlotMasterRow[]; error?: string; migrationRequired?: boolean }> {
  let { data, error } = await admin
    .from("slot_masters")
    .select("id, slot_date, start_at, start_hm, is_published")
    .gte("slot_date", fromKey)
    .lte("slot_date", toKey);

  if (error && error.message.includes("start_hm")) {
    const fb = await admin
      .from("slot_masters")
      .select("id, slot_date, start_at, is_published")
      .gte("slot_date", fromKey)
      .lte("slot_date", toKey);
    data = (fb.data || []).map((r) => ({ ...r, start_hm: null }));
    error = fb.error;
  }

  if (error && error.message.includes("slot_masters")) {
    return {
      rows: [],
      migrationRequired: true,
      error:
        "slot_masters テーブルが未作成です。supabase/migrations/20260925000000_booking_window_slots_instagram.sql を実行してください。",
    };
  }
  if (error) return { rows: [], error: error.message };

  return {
    rows: (data || []).map((r) => ({
      id: r.id as string,
      slot_date: String(r.slot_date).slice(0, 10),
      start_at: (r.start_at as string | null) ?? null,
      start_hm: (r.start_hm as string | null) ?? null,
      is_published: Boolean(r.is_published),
    })),
  };
}

function resolveStartHm(slotDate: string, startAt?: string, startHm?: string) {
  if (startHm && /^\d{2}:\d{2}$/.test(startHm)) return startHm;
  if (!startAt) return null;
  const abs = new Date(startAt);
  if (tokyoDateKey(abs) === slotDate) {
    return tokyoHmFromDate(abs);
  }
  // Legacy: UTC wall digits were meant as Tokyo wall on slot_date
  return `${String(abs.getUTCHours()).padStart(2, "0")}:${String(abs.getUTCMinutes()).padStart(2, "0")}`;
}

type UpsertItem = {
  kind: "day" | "slot";
  slotDate: string;
  startAt?: string;
  startHm?: string;
  isPublished: boolean;
};

async function upsertMaster(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string,
  item: UpsertItem,
  existingRows: SlotMasterRow[],
): Promise<{ ok: true; master: { id: string; is_published: boolean } | null } | { ok: false; error: string; status: number }> {
  const nowIso = new Date().toISOString();

  if (item.kind === "day") {
    const existing =
      existingRows.find(
        (m) => m.slot_date === item.slotDate && isDayMaster(m),
      ) || null;

    if (existing?.id) {
      const { data, error } = await admin
        .from("slot_masters")
        .update({
          is_published: item.isPublished,
          updated_at: nowIso,
          updated_by: userId,
        })
        .eq("id", existing.id)
        .select("id, is_published")
        .single();
      if (error) return { ok: false, error: error.message, status: 500 };
      existing.is_published = item.isPublished;
      return { ok: true, master: data };
    }

    if (item.isPublished) {
      return { ok: true, master: null };
    }

    const payload: Record<string, unknown> = {
      slot_date: item.slotDate,
      start_at: null,
      is_published: false,
      updated_at: nowIso,
      updated_by: userId,
    };
    // start_hm null for day rows when column exists
    payload.start_hm = null;

    let { data, error } = await admin
      .from("slot_masters")
      .insert(payload)
      .select("id, is_published")
      .single();

    if (error && error.message.includes("start_hm")) {
      delete payload.start_hm;
      const fb = await admin
        .from("slot_masters")
        .insert(payload)
        .select("id, is_published")
        .single();
      data = fb.data;
      error = fb.error;
    }
    if (error) return { ok: false, error: error.message, status: 500 };
    if (data) {
      existingRows.push({
        id: data.id,
        slot_date: item.slotDate,
        start_at: null,
        start_hm: null,
        is_published: false,
      });
    }
    return { ok: true, master: data };
  }

  // slot
  const hm =
    (item.startHm && /^\d{2}:\d{2}$/.test(item.startHm)
      ? item.startHm
      : null) ||
    (item.startAt ? resolveStartHm(item.slotDate, item.startAt, item.startHm) : null);

  if (!hm) {
    return { ok: false, error: "startHm または startAt が必要です。", status: 400 };
  }

  const correctStart = tokyoWallDate(item.slotDate, hm);
  const correctIso = correctStart.toISOString();

  const existing =
    existingRows.find((m) =>
      masterMatchesSlot(m, item.slotDate, correctIso, hm),
    ) || null;

  if (existing?.id) {
    const updatePayload: Record<string, unknown> = {
      is_published: item.isPublished,
      start_at: correctIso,
      updated_at: nowIso,
      updated_by: userId,
    };
    let { data, error } = await admin
      .from("slot_masters")
      .update({ ...updatePayload, start_hm: hm })
      .eq("id", existing.id)
      .select("id, is_published")
      .single();

    if (error && error.message.includes("start_hm")) {
      const fb = await admin
        .from("slot_masters")
        .update(updatePayload)
        .eq("id", existing.id)
        .select("id, is_published")
        .single();
      data = fb.data;
      error = fb.error;
    }
    if (error) return { ok: false, error: error.message, status: 500 };
    existing.is_published = item.isPublished;
    existing.start_at = correctIso;
    existing.start_hm = hm;
    return { ok: true, master: data };
  }

  if (item.isPublished) {
    return { ok: true, master: null };
  }

  const insertPayload: Record<string, unknown> = {
    slot_date: item.slotDate,
    start_at: correctIso,
    start_hm: hm,
    is_published: false,
    updated_at: nowIso,
    updated_by: userId,
  };

  let { data, error } = await admin
    .from("slot_masters")
    .insert(insertPayload)
    .select("id, is_published")
    .single();

  if (error && error.message.includes("start_hm")) {
    delete insertPayload.start_hm;
    const fb = await admin
      .from("slot_masters")
      .insert(insertPayload)
      .select("id, is_published")
      .single();
    data = fb.data;
    error = fb.error;
  }
  if (error) return { ok: false, error: error.message, status: 500 };
  if (data) {
    existingRows.push({
      id: data.id,
      slot_date: item.slotDate,
      start_at: correctIso,
      start_hm: hm,
      is_published: false,
    });
  }
  return { ok: true, master: data };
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

  const loaded = await loadMasters(admin, fromKey, toKey);
  if (loaded.migrationRequired) {
    return NextResponse.json(
      { error: loaded.error, migrationRequired: true },
      { status: 503 },
    );
  }
  if (loaded.error) {
    return NextResponse.json({ error: loaded.error }, { status: 500 });
  }

  const masterRows = loaded.rows;

  const daysOut = Array.from({ length: days }, (_, i) => {
    const dayKey = format(addDays(fromDay, i), "yyyy-MM-dd");
    const dayMaster = masterRows.find(
      (m) => m.slot_date === dayKey && isDayMaster(m),
    );
    const slots = generateDaySlotsForDateKey(dayKey, facility, []).map(
      (slot) => {
        const startIso = slot.start.toISOString();
        const slotMaster = masterRows.find((m) =>
          masterMatchesSlot(m, dayKey, startIso, slot.startHm),
        );
        const dayPublished = dayMaster ? dayMaster.is_published : true;
        const slotPublished = slotMaster ? slotMaster.is_published : true;
        return {
          label: slot.label,
          startAt: startIso,
          startHm: slot.startHm,
          endAt: slot.end.toISOString(),
          isPublished: dayPublished && slotPublished,
          dayPublished,
          slotPublished,
          masterId: slotMaster?.id ?? null,
        };
      },
    );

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
 * PATCH body (single):
 * { kind: "day", slotDate, isPublished }
 * { kind: "slot", slotDate, startAt?, startHm?, isPublished }
 *
 * PATCH body (bulk):
 * { kind: "bulk", isPublished, items: [{ kind, slotDate, startAt?, startHm? }, ...] }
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
    kind?: "day" | "slot" | "bulk";
    slotDate?: string;
    startAt?: string;
    startHm?: string;
    isPublished?: boolean;
    items?: Array<{
      kind: "day" | "slot";
      slotDate: string;
      startAt?: string;
      startHm?: string;
    }>;
  };

  const items: UpsertItem[] = [];

  if (body.kind === "bulk") {
    if (typeof body.isPublished !== "boolean" || !Array.isArray(body.items)) {
      return NextResponse.json({ error: "パラメータが不正です。" }, { status: 400 });
    }
    for (const it of body.items) {
      if (
        !it.kind ||
        !it.slotDate ||
        !/^\d{4}-\d{2}-\d{2}$/.test(it.slotDate)
      ) {
        return NextResponse.json({ error: "パラメータが不正です。" }, { status: 400 });
      }
      items.push({
        kind: it.kind,
        slotDate: it.slotDate,
        startAt: it.startAt,
        startHm: it.startHm,
        isPublished: body.isPublished,
      });
    }
  } else if (body.kind === "day" || body.kind === "slot") {
    if (
      !body.slotDate ||
      typeof body.isPublished !== "boolean" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(body.slotDate)
    ) {
      return NextResponse.json({ error: "パラメータが不正です。" }, { status: 400 });
    }
    if (body.kind === "slot" && !body.startAt && !body.startHm) {
      return NextResponse.json(
        { error: "startAt または startHm が必要です。" },
        { status: 400 },
      );
    }
    items.push({
      kind: body.kind,
      slotDate: body.slotDate,
      startAt: body.startAt,
      startHm: body.startHm,
      isPublished: body.isPublished,
    });
  } else {
    return NextResponse.json({ error: "パラメータが不正です。" }, { status: 400 });
  }

  if (items.length === 0) {
    return NextResponse.json({ error: "対象がありません。" }, { status: 400 });
  }

  const dates = [...new Set(items.map((i) => i.slotDate))].sort();
  const loaded = await loadMasters(admin, dates[0], dates[dates.length - 1]);
  if (loaded.migrationRequired) {
    return NextResponse.json({ error: loaded.error }, { status: 503 });
  }
  if (loaded.error) {
    return NextResponse.json({ error: loaded.error }, { status: 500 });
  }

  const results: Array<{ id: string; is_published: boolean } | null> = [];
  for (const item of items) {
    const res = await upsertMaster(admin, auth.user.id, item, loaded.rows);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    results.push(res.master);
  }

  const published = items[0]?.isPublished ?? false;
  await writeSystemLog({
    actorId: auth.user.id,
    category: "slot_masters",
    message: published
      ? items.length > 1
        ? `${items.length}件を公開しました`
        : `${items[0].kind === "day" ? "日" : "枠"}を公開しました`
      : items.length > 1
        ? `${items.length}件の受付を停止しました`
        : `${items[0].kind === "day" ? "日" : "枠"}の受付を停止しました`,
    meta: {
      kind: body.kind,
      count: items.length,
      facilityId: FACILITY_ID,
      items: items.map((i) => ({
        kind: i.kind,
        slotDate: i.slotDate,
        startHm: i.startHm ?? null,
        startAt: i.startAt ?? null,
      })),
    },
  });

  return NextResponse.json({
    ok: true,
    master: results.length === 1 ? results[0] : null,
    masters: results,
    isPublished: published,
    count: items.length,
  });
}
