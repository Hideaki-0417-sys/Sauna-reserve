import { NextResponse } from "next/server";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";
import { requireManager } from "@/lib/auth/require-manager";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MenuItem } from "@/types/database";

const SELECT_FULL =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, airpay_payment_url, created_at, updated_at";

const SELECT_WITH_IMAGE =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, created_at, updated_at";

const SELECT_BASIC =
  "id, name, description, price_yen, category, is_active, sort_order, created_at, updated_at";

function normalize(row: Record<string, unknown>): MenuItem {
  return {
    id: row.id as string,
    name: row.name as string,
    description: (row.description as string | null) ?? null,
    price_yen: row.price_yen as number,
    category: row.category as "food" | "drink",
    is_active: row.is_active as boolean,
    sort_order: row.sort_order as number,
    image_url: (row.image_url as string | null | undefined) ?? null,
    airpay_payment_url: parseAirpayPaymentUrl(row.airpay_payment_url).url,
  };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = (await request.json()) as Partial<MenuItem>;
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof body.name === "string") patch.name = body.name.trim();
  if (typeof body.description === "string") {
    patch.description = body.description.trim() || null;
  }
  if (typeof body.price_yen === "number") patch.price_yen = body.price_yen;
  if (body.category === "food" || body.category === "drink") {
    patch.category = body.category;
  }
  if (typeof body.is_active === "boolean") patch.is_active = body.is_active;
  if (typeof body.sort_order === "number") patch.sort_order = body.sort_order;
  if (typeof body.image_url === "string") {
    patch.image_url = body.image_url.trim() || null;
  }
  if ("airpay_payment_url" in body) {
    const airpay = parseAirpayPaymentUrl(body.airpay_payment_url);
    if (airpay.error) {
      return NextResponse.json({ error: airpay.error }, { status: 400 });
    }
    patch.airpay_payment_url = airpay.url;
  }

  const first = await admin
    .from("menu_items")
    .update(patch)
    .eq("id", id)
    .select(SELECT_FULL)
    .single();

  if (!first.error && first.data) {
    return NextResponse.json({
      item: normalize(first.data as Record<string, unknown>),
    });
  }

  const message = first.error?.message || "";
  const missingOptional =
    message.includes("image_url") ||
    message.includes("airpay_payment_url") ||
    message.includes("schema cache");
  if (first.error && missingOptional) {
    const withoutAirpay = { ...patch };
    delete withoutAirpay.airpay_payment_url;
    const second = await admin
      .from("menu_items")
      .update(withoutAirpay)
      .eq("id", id)
      .select(SELECT_WITH_IMAGE)
      .single();
    if (!second.error && second.data) {
      return NextResponse.json({
        item: normalize(second.data as Record<string, unknown>),
        warning:
          "保存しました。決済URL列が未作成です。SQL（20261130000000_menu_airpay_payment_url.sql）を実行してください。",
      });
    }

    const withoutImage = { ...withoutAirpay };
    delete withoutImage.image_url;
    const third = await admin
      .from("menu_items")
      .update(withoutImage)
      .eq("id", id)
      .select(SELECT_BASIC)
      .single();
    if (third.error) {
      return NextResponse.json({ error: third.error.message }, { status: 500 });
    }
    return NextResponse.json({
      item: normalize(third.data as Record<string, unknown>),
      warning:
        "保存しました。画像列または決済URL列が未作成です。supabase/migrations の menu_image と 20261130000000_menu_airpay_payment_url.sql を実行してください。",
    });
  }

  return NextResponse.json(
    { error: first.error?.message || "更新に失敗しました。" },
    { status: 500 },
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { error } = await admin.from("menu_items").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
