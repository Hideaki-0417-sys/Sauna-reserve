import { NextResponse } from "next/server";
import { requireManager } from "@/lib/auth/require-manager";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MenuItem } from "@/types/database";

const SELECT =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, created_at, updated_at";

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
    .from("menu_items")
    .select(SELECT)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: (data || []) as MenuItem[] });
}

export async function POST(request: Request) {
  const auth = await requireManager();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as Partial<MenuItem>;
  const name = (body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "名称は必須です。" }, { status: 400 });
  }

  const category = body.category === "food" ? "food" : "drink";
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("menu_items")
    .insert({
      name,
      description: (body.description || "").trim() || null,
      price_yen: Number(body.price_yen) || 0,
      category,
      is_active: body.is_active !== false,
      sort_order: Number(body.sort_order) || 0,
      image_url: body.image_url?.trim() || null,
    })
    .select(SELECT)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}
