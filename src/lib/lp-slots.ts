import type { MediaPurpose } from "@/types/database";

export type LpSlotId =
  | "hero"
  | "about"
  | "space-sauna"
  | "space-cold"
  | "space-lounge"
  | "access";

export type LpSlotDef = {
  id: LpSlotId;
  label: string;
  size: string;
  note: string;
  purpose: MediaPurpose;
  defaultUrl: string;
  defaultAlt: string;
};

/** title 列に slot id を保存して LP 枠と紐づける */
export const LP_SLOTS: LpSlotDef[] = [
  {
    id: "hero",
    label: "ヒーロー（TOP最上部）",
    size: "推奨 1920×1080",
    note: "LP一番上の大きな写真",
    purpose: "hero",
    defaultUrl: "/images/hero-sauna.png",
    defaultAlt: "高級個室プライベートサウナの室内。暗色の木目と柔らかな照明",
  },
  {
    id: "about",
    label: "コンセプト帯",
    size: "推奨 1400×900",
    note: "コンセプトセクション横の写真",
    purpose: "gallery",
    defaultUrl: "/images/amenities.png",
    defaultAlt: "高級アメニティとタオルが並ぶトレイ",
  },
  {
    id: "space-sauna",
    label: "空間① サウナ室",
    size: "推奨 1200×900",
    note: "空間カード左",
    purpose: "gallery",
    defaultUrl: "/images/space-sauna.png",
    defaultAlt: "暗色の個室サウナ室。ストーンヒーターと柔らかな照明",
  },
  {
    id: "space-cold",
    label: "空間② 水風呂",
    size: "推奨 1200×900",
    note: "空間カード中央",
    purpose: "gallery",
    defaultUrl: "/images/space-plunge.png",
    defaultAlt: "薄暗い照明の大理石調プライベート水風呂",
  },
  {
    id: "space-lounge",
    label: "空間③ ととのいの間",
    size: "推奨 1200×900",
    note: "空間カード右",
    purpose: "gallery",
    defaultUrl: "/images/space-lounge.png",
    defaultAlt: "ベルベットソファのある高級ととのいラウンジ",
  },
  {
    id: "access",
    label: "アクセス補助画像",
    size: "推奨 1000×700",
    note: "地図の上／代わりの入口イメージ（任意）",
    purpose: "other",
    defaultUrl: "",
    defaultAlt: "施設アクセスイメージ",
  },
];

export function isLpSlotId(value: string): value is LpSlotId {
  return LP_SLOTS.some((s) => s.id === value);
}
