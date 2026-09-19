import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { isLpSlotId, LP_SLOTS } from "@/lib/lp-slots";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MediaAsset } from "@/types/database";

const SELECT =
  "id, purpose, title, storage_path, public_url, alt_text, sort_order, is_active, updated_at";

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function extFromMime(mime: string) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

export async function POST(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const form = await request.formData();
  const slotId = String(form.get("slotId") || "");
  const alt = String(form.get("alt") || "").trim();
  const file = form.get("file");

  if (!isLpSlotId(slotId)) {
    return NextResponse.json({ error: "不正なスロットです。" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "画像ファイルを選んでください。" }, { status: 400 });
  }
  if (!ALLOWED.has(file.type)) {
    return NextResponse.json(
      { error: "JPEG / PNG / WebP / GIF のみアップロードできます。" },
      { status: 400 },
    );
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json(
      { error: "ファイルサイズは5MB以下にしてください。" },
      { status: 400 },
    );
  }

  const slot = LP_SLOTS.find((s) => s.id === slotId)!;
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const ext = extFromMime(file.type);
  const storagePath = `${slotId}/${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: upErr } = await admin.storage
    .from("lp-media")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (upErr) {
    return NextResponse.json(
      {
        error:
          upErr.message.includes("Bucket not found")
            ? "Storage バケット lp-media が未作成です。supabase/migrations/20260919000001_lp_media_storage.sql を実行してください。"
            : upErr.message,
      },
      { status: 500 },
    );
  }

  const { data: pub } = admin.storage.from("lp-media").getPublicUrl(storagePath);
  const publicUrl = pub.publicUrl;

  const { data: existing } = await admin
    .from("media_assets")
    .select("id")
    .eq("title", slot.id)
    .maybeSingle();

  const payload = {
    purpose: slot.purpose,
    title: slot.id,
    storage_path: storagePath,
    public_url: publicUrl,
    alt_text: alt || slot.defaultAlt,
    sort_order: LP_SLOTS.findIndex((s) => s.id === slot.id),
    is_active: true,
    updated_at: new Date().toISOString(),
  };

  let row: MediaAsset;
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
      url: row.public_url || row.storage_path,
      alt: row.alt_text || slot.defaultAlt,
      isActive: row.is_active,
    },
  });
}
