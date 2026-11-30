import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";
import type { MenuItem } from "@/types/database";

const SELECT_FULL =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, airpay_payment_url, created_at, updated_at";

const SELECT_WITH_IMAGE =
  "id, name, description, price_yen, category, is_active, sort_order, image_url, created_at, updated_at";

const SELECT_BASIC =
  "id, name, description, price_yen, category, is_active, sort_order, created_at, updated_at";

const AIRPAY_MIGRATION = "20261130000000_menu_airpay_payment_url.sql";

function normalize(rows: Record<string, unknown>[]): MenuItem[] {
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string | null) ?? null,
    price_yen: r.price_yen as number,
    category: r.category as "food" | "drink",
    is_active: r.is_active as boolean,
    sort_order: r.sort_order as number,
    image_url: (r.image_url as string | null | undefined) ?? null,
    airpay_payment_url: parseAirpayPaymentUrl(r.airpay_payment_url).url,
  }));
}

function isMissingColumn(message: string, column: string) {
  const text = message.toLowerCase();
  return (
    text.includes(column.toLowerCase()) &&
    (text.includes("does not exist") ||
      text.includes("schema cache") ||
      text.includes("could not find"))
  );
}

/** image_url 列が未適用でも一覧が壊れないようにする */
export async function fetchMenuItems(
  client: SupabaseClient,
  opts?: { activeOnly?: boolean },
): Promise<{ items: MenuItem[]; error?: string }> {
  async function read(select: string) {
    let query = client
      .from("menu_items")
      .select(select)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (opts?.activeOnly) query = query.eq("is_active", true);
    return query;
  }

  const first = await read(SELECT_FULL);
  if (!first.error && first.data) {
    return { items: normalize(first.data as unknown as Record<string, unknown>[]) };
  }

  const message = first.error?.message || "";
  const select = isMissingColumn(message, "airpay_payment_url")
    ? SELECT_WITH_IMAGE
    : isMissingColumn(message, "image_url")
      ? SELECT_BASIC
      : "";
  if (!select) return { items: [], error: message || "読み込みに失敗しました。" };

  const second = await read(select);
  if (second.error && isMissingColumn(second.error.message, "image_url")) {
    const third = await read(SELECT_BASIC);
    if (third.error) return { items: [], error: third.error.message };
    return { items: normalize((third.data || []) as unknown as Record<string, unknown>[]) };
  }
  if (second.error) return { items: [], error: second.error.message };
  return { items: normalize((second.data || []) as unknown as Record<string, unknown>[]) };
}

export async function insertMenuItem(
  client: SupabaseClient,
  row: {
    name: string;
    description: string | null;
    price_yen: number;
    category: "food" | "drink";
    is_active: boolean;
    sort_order: number;
    image_url?: string | null;
    airpay_payment_url?: string | null;
  },
): Promise<{ item?: MenuItem; error?: string }> {
  const base = {
    name: row.name,
    description: row.description,
    price_yen: row.price_yen,
    category: row.category,
    is_active: row.is_active,
    sort_order: row.sort_order,
  };
  const withAll = await client
    .from("menu_items")
    .insert({
      ...base,
      image_url: row.image_url ?? null,
      airpay_payment_url: row.airpay_payment_url ?? null,
    })
    .select(SELECT_FULL)
    .single();

  if (!withAll.error && withAll.data) {
    return { item: normalize([withAll.data as Record<string, unknown>])[0] };
  }

  const message = withAll.error?.message || "";
  if (isMissingColumn(message, "airpay_payment_url")) {
    const withoutAirpay = await client
      .from("menu_items")
      .insert({ ...base, image_url: row.image_url ?? null })
      .select(SELECT_WITH_IMAGE)
      .single();
    if (!withoutAirpay.error && withoutAirpay.data) {
      return {
        item: normalize([withoutAirpay.data as Record<string, unknown>])[0],
        error: `メニューは保存されました。決済URL列が未作成のため、SQL（${AIRPAY_MIGRATION}）を実行するとAirペイのリンクを付けられます。`,
      };
    }
  }

  if (
    isMissingColumn(message, "image_url") ||
    isMissingColumn(message, "airpay_payment_url")
  ) {
    const without = await client.from("menu_items").insert(base).select(SELECT_BASIC).single();
    if (without.error) return { error: without.error.message };
    return {
      item: normalize([without.data as Record<string, unknown>])[0],
      error:
        "メニューは保存されました。画像列または決済URL列が未作成です。supabase/migrations の menu_image と menu_airpay_payment_url を実行してください。",
    };
  }

  return { error: message || "保存に失敗しました。" };
}
