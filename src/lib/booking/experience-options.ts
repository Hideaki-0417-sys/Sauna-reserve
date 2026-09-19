/**
 * 体験オプション（アロマ・水着）の共有マスタ
 * CMS / 予約画面は Supabase `options` 経由の API を利用。
 */

export type ExperienceOption = {
  id: string;
  name: string;
  /** 「アロマ」|「水着」ほか */
  category: string;
  price_yen: number;
  is_active: boolean;
  tagline?: string;
  description?: string;
  notes?: string;
  image?: string;
  /** 水着のとき: rental。持参は予約画面側で固定表示 */
  swim_kind?: "rental" | null;
};

export const OPTIONS_CHANGED_EVENT = "macachette-options";

export const DEFAULT_EXPERIENCE_OPTIONS: ExperienceOption[] = [
  {
    id: "citrus",
    name: "シトラス",
    category: "アロマ",
    price_yen: 0,
    is_active: true,
    tagline: "朝の光のような、澄んだ香り",
    description:
      "柚子とベルガモットがふんわり広がる、明るくやさしい香り。水風呂のあと、気分がすっと整います。",
    notes: "柚子 · ベルガモット",
    image: "/images/aroma-citrus-v2.png",
  },
  {
    id: "woody",
    name: "ウッディ",
    category: "アロマ",
    price_yen: 0,
    is_active: true,
    tagline: "深い呼吸に、やわらかな木の香り",
    description:
      "ヒノキとサンダルウッド。湯気にのって、空間全体をやさしく包みこむ香りです。",
    notes: "ヒノキ · サンダルウッド",
    image: "/images/aroma-woody-v2.png",
  },
  {
    id: "floral",
    name: "フローラル",
    category: "アロマ",
    price_yen: 0,
    is_active: true,
    tagline: "肌に残る、静かな花の香り",
    description:
      "ラベンダーとネロリ。ととのいの間の灯りに溶ける、長くやさしい余韻の香り。",
    notes: "ネロリ · ラベンダー",
    image: "/images/aroma-floral-v2.png",
  },
  {
    id: "swimsuit",
    name: "水着レンタル",
    category: "水着",
    price_yen: 1000,
    is_active: true,
    swim_kind: "rental",
    description: "施設のレンタル水着をご利用いただけます。",
  },
];

let memoryCache: ExperienceOption[] | null = null;

export async function fetchExperienceOptions(): Promise<ExperienceOption[]> {
  try {
    const res = await fetch("/api/options", { cache: "no-store" });
    const json = (await res.json()) as { options?: ExperienceOption[] };
    const next =
      json.options && json.options.length > 0
        ? json.options
        : DEFAULT_EXPERIENCE_OPTIONS.map((o) => ({ ...o }));
    memoryCache = next;
    return next.map((o) => ({ ...o }));
  } catch {
    return (memoryCache || DEFAULT_EXPERIENCE_OPTIONS).map((o) => ({ ...o }));
  }
}

/** 同期フォールバック（キャッシュ or デフォルト） */
export function loadExperienceOptions(): ExperienceOption[] {
  return (memoryCache || DEFAULT_EXPERIENCE_OPTIONS).map((o) => ({ ...o }));
}

export function activeAromas(rows: ExperienceOption[] = loadExperienceOptions()) {
  return rows.filter((o) => o.category === "アロマ" && o.is_active);
}

export function activeSwimRentals(
  rows: ExperienceOption[] = loadExperienceOptions(),
) {
  return rows.filter((o) => o.category === "水着" && o.is_active);
}

export function newOptionId() {
  return `opt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
