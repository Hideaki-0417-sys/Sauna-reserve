import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import {
  experienceToDbPayload,
  rowToExperience,
} from "@/lib/options-map";
import type { ExperienceOption } from "@/lib/booking/experience-options";
import { writeSystemLog } from "@/lib/system-log";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT =
  "id, name, description, price_yen, category, is_active, sort_order, meta";

export async function GET() {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("options")
    .select(SELECT)
    .order("sort_order", { ascending: true });

  if (error) {
    // meta 列未適用時のフォールバック
    if (error.message.includes("meta")) {
      const fb = await admin
        .from("options")
        .select("id, name, description, price_yen, category, is_active, sort_order")
        .order("sort_order", { ascending: true });
      if (fb.error) {
        return NextResponse.json({ error: fb.error.message }, { status: 500 });
      }
      return NextResponse.json({
        options: (fb.data || []).map((r) =>
          rowToExperience({ ...r, meta: {} }),
        ),
        warning: "meta 列が未作成です。20260919000003_cms_persistence.sql を実行してください。",
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    options: (data || []).map((r) =>
      rowToExperience(r as Parameters<typeof rowToExperience>[0]),
    ),
  });
}

export async function PUT(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as { options?: ExperienceOption[] };
  const options = body.options || [];
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const { data: existing } = await admin.from("options").select("id");
  const keepIds = new Set(
    options.map((o) => o.id).filter((id) => !id.startsWith("opt-")),
  );

  for (const row of existing || []) {
    if (!keepIds.has(row.id as string)) {
      await admin.from("options").delete().eq("id", row.id);
    }
  }

  const saved: ExperienceOption[] = [];
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const payload = experienceToDbPayload(opt, i + 1);
    const isNew = !opt.id || opt.id.startsWith("opt-");

    if (isNew) {
      const { data, error } = await admin
        .from("options")
        .insert(payload)
        .select(SELECT)
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      saved.push(rowToExperience(data as Parameters<typeof rowToExperience>[0]));
    } else {
      const { data, error } = await admin
        .from("options")
        .update(payload)
        .eq("id", opt.id)
        .select(SELECT)
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      saved.push(rowToExperience(data as Parameters<typeof rowToExperience>[0]));
    }
  }

  await writeSystemLog({
    actorId: auth.user.id,
    category: "options",
    message: `体験オプションを保存しました（${saved.length}件）`,
  });

  return NextResponse.json({ options: saved });
}
