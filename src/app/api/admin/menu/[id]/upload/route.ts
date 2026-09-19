import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { createAdminClient } from "@/lib/supabase/admin";

const SELECT =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, created_at, updated_at";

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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const form = await request.formData();
  const file = form.get("file");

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

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data: existing } = await admin
    .from("menu_items")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "メニューが見つかりません。" }, { status: 404 });
  }

  const ext = extFromMime(file.type);
  const storagePath = `menu/${id}/${Date.now()}.${ext}`;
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
  const imageUrl = pub.publicUrl;

  const { data, error } = await admin
    .from("menu_items")
    .update({
      image_url: imageUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(SELECT)
    .single();

  if (error) {
    return NextResponse.json(
      {
        error:
          error.message.includes("image_url")
            ? "image_url 列が未作成です。supabase/migrations/20260919000002_menu_image.sql を実行してください。"
            : error.message,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ item: data });
}
