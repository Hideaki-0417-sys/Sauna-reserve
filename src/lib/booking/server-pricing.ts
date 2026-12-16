import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_EXPERIENCE_OPTIONS } from "@/lib/booking/experience-options";
import { eventUnitPrice } from "@/lib/booking/event-checkout";
import { calcBookingTotal } from "@/lib/booking/pricing";
import type { PublicFacility } from "@/lib/facility-public";

export type ServerPrice = {
  /** 基本料金＋追加人数料金（イベントは単価×人数）。 */
  baseAmount: number;
  /** オプション＋メニュー。 */
  optionsAmount: number;
  menuAmount: number;
  total: number;
};

export type PriceSelection = {
  guests: number;
  isEvent: boolean;
  /** イベント単価（posts.booking_price_yen）。イベント時のみ。 */
  eventPriceYen?: number | null;
  /** アロマ名（通常貸切）。 */
  aromaName?: string;
  /** 水着選択: "bring" | オプションID | "rental"。 */
  swim?: string;
  /** 将来用: オプションID一覧（指定があればこちらを優先）。 */
  optionIds?: string[];
  /** 将来用: メニュー選択。 */
  menuItems?: { id: string; quantity: number }[];
};

type OptionRow = {
  id: string;
  name: string;
  price_yen: number;
  category: string;
  is_active: boolean;
};

async function loadActiveOptions(
  admin: SupabaseClient,
): Promise<OptionRow[]> {
  const { data, error } = await admin
    .from("options")
    .select("id, name, price_yen, category, is_active")
    .eq("is_active", true);
  if (error || !data || data.length === 0) {
    // DB未登録・取得失敗時はコード側の初期マスタで計算する（表示価格と一致させる）。
    return DEFAULT_EXPERIENCE_OPTIONS.filter((o) => o.is_active).map((o) => ({
      id: o.id,
      name: o.name,
      price_yen: o.price_yen,
      category: o.category === "水着" ? "rental" : "aroma",
      is_active: true,
    }));
  }
  return data as OptionRow[];
}

async function loadMenuAmount(
  admin: SupabaseClient,
  menuItems: { id: string; quantity: number }[],
): Promise<number> {
  if (menuItems.length === 0) return 0;
  const ids = [...new Set(menuItems.map((m) => m.id).filter(Boolean))];
  if (ids.length === 0) return 0;
  const { data, error } = await admin
    .from("menu_items")
    .select("id, price_yen, is_active")
    .in("id", ids)
    .eq("is_active", true);
  if (error || !data) return 0;
  const priceById = new Map(
    (data as { id: string; price_yen: number }[]).map((r) => [
      r.id,
      Math.max(0, Number(r.price_yen) || 0),
    ]),
  );
  return menuItems.reduce((sum, item) => {
    const price = priceById.get(item.id);
    if (price == null) return sum;
    const qty = Math.max(1, Math.min(99, Math.floor(item.quantity) || 1));
    return sum + price * qty;
  }, 0);
}

/**
 * 予約金額をサーバー側で再計算する。クライアント送信の total は信用しない。
 * 通常貸切: 基本料金（基本人数まで）＋追加人数料金＋オプション＋メニュー。
 * イベント: 単価（posts.booking_price_yen）×人数。
 */
export async function calcServerPrice(
  admin: SupabaseClient,
  facility: PublicFacility,
  selection: PriceSelection,
): Promise<ServerPrice> {
  const guests = Math.max(1, Math.floor(selection.guests) || 1);

  if (selection.isEvent) {
    const unit = eventUnitPrice({
      booking_price_yen: selection.eventPriceYen ?? null,
    });
    const total = unit * guests;
    return { baseAmount: total, optionsAmount: 0, menuAmount: 0, total };
  }

  const options = await loadActiveOptions(admin);
  const selected: { price_yen: number }[] = [];

  if (selection.optionIds && selection.optionIds.length > 0) {
    const byId = new Map(options.map((o) => [o.id, o]));
    for (const id of selection.optionIds) {
      const row = byId.get(id);
      if (row) selected.push({ price_yen: Math.max(0, row.price_yen || 0) });
    }
  } else {
    // 現行の予約画面はアロマ名＋水着選択のみを送る。
    const aromaName = (selection.aromaName || "").trim();
    if (aromaName && aromaName !== "イベント") {
      const aroma = options.find(
        (o) => o.category === "aroma" && o.name === aromaName,
      );
      if (aroma) selected.push({ price_yen: Math.max(0, aroma.price_yen || 0) });
    }
    const swimRaw = (selection.swim || "bring").trim();
    if (swimRaw && swimRaw !== "bring") {
      const [swimId, qtyRaw] = swimRaw.split(":");
      const qtyParts = (qtyRaw || "1").split("-").map((v) => parseInt(v, 10) || 0);
      const qty = Math.min(6, Math.max(1, qtyParts.reduce((a, b) => a + b, 0) || 1));
      const rental =
        options.find((o) => o.category === "rental" && o.id === swimId) ||
        options.find((o) => o.category === "rental");
      if (rental) {
        for (let i = 0; i < qty; i++) {
          selected.push({ price_yen: Math.max(0, rental.price_yen || 0) });
        }
      }
    }
  }

  const menuAmount = await loadMenuAmount(admin, selection.menuItems || []);
  const priced = calcBookingTotal({
    settings: facility,
    guestCount: guests,
    options: selected,
    menus: menuAmount > 0 ? [{ item: { price_yen: menuAmount }, quantity: 1 }] : [],
  });

  return {
    baseAmount: priced.baseAmount,
    optionsAmount: priced.optionsAmount + priced.menuAmount,
    menuAmount: priced.menuAmount,
    total: priced.total,
  };
}
