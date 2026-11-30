import { NextResponse } from "next/server";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";
import { requireManager } from "@/lib/auth/require-manager";
import { fetchMenuItems, insertMenuItem } from "@/lib/menu-db";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { items, error } = await fetchMenuItems(admin);
  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
    price_yen?: number;
    category?: "food" | "drink";
    is_active?: boolean;
    sort_order?: number;
    image_url?: string;
    airpay_payment_url?: string | null;
  };

  const name = (body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "名称は必須です。" }, { status: 400 });
  }

  const airpay = parseAirpayPaymentUrl(body.airpay_payment_url);
  if (airpay.error) {
    return NextResponse.json({ error: airpay.error }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const result = await insertMenuItem(admin, {
    name,
    description: (body.description || "").trim() || null,
    price_yen: Number(body.price_yen) || 0,
    category: body.category === "food" ? "food" : "drink",
    is_active: body.is_active !== false,
    sort_order: Number(body.sort_order) || 0,
    image_url: body.image_url?.trim() || null,
    airpay_payment_url: airpay.url,
  });

  if (!result.item) {
    return NextResponse.json(
      { error: result.error || "保存に失敗しました。" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    item: result.item,
    warning: result.error || undefined,
  });
}
