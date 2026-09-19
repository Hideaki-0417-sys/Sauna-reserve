import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { isLpSlotId, LP_SLOTS } from "@/lib/lp-slots";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MediaAsset } from "@/types/database";

const SELECT =
  "id, purpose, title, storage_path, public_url, alt_text, sort_order, is_active, updated_at";

export async function GET() {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("media_assets")
    .select(SELECT)
    .in(
      "title",
      LP_SLOTS.map((s) => s.id),
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const bySlot = Object.fromEntries(
    ((data || []) as MediaAsset[]).map((row) => [row.title, row]),
  );

  const slots = LP_SLOTS.map((slot) => {
    const row = bySlot[slot.id];
    return {
      ...slot,
      assetId: row?.id || null,
      url: row?.public_url || row?.storage_path || slot.defaultUrl,
      alt: row?.alt_text || slot.defaultAlt,
      isActive: row ? row.is_active : true,
    };
  });

  return NextResponse.json({ slots });
}

export async function PUT(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    slotId?: string;
    url?: string;
    alt?: string;
    isActive?: boolean;
  };

  if (!body.slotId || !isLpSlotId(body.slotId)) {
    return NextResponse.json({ error: "不正なスロットです。" }, { status: 400 });
  }

  const slot = LP_SLOTS.find((s) => s.id === body.slotId)!;
  const url = (body.url ?? "").trim();
  const alt = (body.alt ?? slot.defaultAlt).trim();
  const isActive = body.isActive !== false;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data: existing } = await admin
    .from("media_assets")
    .select("id, storage_path, public_url")
    .eq("title", slot.id)
    .maybeSingle();

  const storagePath =
    url.startsWith("http") && existing?.storage_path
      ? existing.storage_path
      : url || slot.defaultUrl || `slot/${slot.id}`;

  const payload = {
    purpose: slot.purpose,
    title: slot.id,
    storage_path: storagePath,
    public_url: url || existing?.public_url || null,
    alt_text: alt || null,
    sort_order: LP_SLOTS.findIndex((s) => s.id === slot.id),
    is_active: isActive,
    updated_at: new Date().toISOString(),
  };

  let row: MediaAsset | null = null;
  if (existing?.id) {
    const { data, error } = await admin
      .from("media_assets")
      .update(payload)
      .eq("id", existing.id)
      .select(SELECT)
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    row = data as MediaAsset;
  } else {
    const { data, error } = await admin
      .from("media_assets")
      .insert(payload)
      .select(SELECT)
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    row = data as MediaAsset;
  }

  return NextResponse.json({
    slot: {
      ...slot,
      assetId: row.id,
      url: row.public_url || row.storage_path || slot.defaultUrl,
      alt: row.alt_text || slot.defaultAlt,
      isActive: row.is_active,
    },
  });
}
