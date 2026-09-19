"use client";

import { FacilityOwnerGate } from "@/components/admin/role-gate";

const SLOTS = [
  {
    id: "hero",
    label: "ヒーロー（TOP最上部）",
    size: "推奨 1920×1080",
    note: "LP一番上の大きな写真",
  },
  {
    id: "about",
    label: "コンセプト帯",
    size: "推奨 1400×900",
    note: "「私たちについて／コンセプト」セクション横の写真",
  },
  {
    id: "space-sauna",
    label: "空間① サウナ室",
    size: "推奨 1200×900",
    note: "空間カード左",
  },
  {
    id: "space-cold",
    label: "空間② 水風呂",
    size: "推奨 1200×900",
    note: "空間カード中央",
  },
  {
    id: "space-lounge",
    label: "空間③ ととのいの間",
    size: "推奨 1200×900",
    note: "空間カード右",
  },
  {
    id: "access",
    label: "アクセス補助画像",
    size: "推奨 1000×700",
    note: "地図の代わり／入口イメージ（任意）",
  },
] as const;

function MediaGrid() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">LP画像</h1>
      <p className="mt-2 text-sm text-white/45">
        枠ごとに「LPのどこに出るか」が分かるようにしています。本番は Storage
        へアップロードします。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {SLOTS.map((slot) => (
          <div
            key={slot.id}
            className="border border-white/10 bg-[#161616] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-[0.2em] text-[#c4a574]/80">
                  {slot.id.toUpperCase()}
                </p>
                <h2 className="mt-1 font-serif text-lg text-white">
                  {slot.label}
                </h2>
                <p className="mt-1 text-xs text-white/45">{slot.note}</p>
              </div>
              <p className="shrink-0 text-[10px] text-white/30">{slot.size}</p>
            </div>
            <div className="mt-4 flex aspect-[16/10] items-center justify-center border border-dashed border-white/20 bg-black/30 text-center text-xs text-white/35">
              画像枠
              <br />
              （未設定）
            </div>
            <button
              type="button"
              onClick={() =>
                alert("デモです。Supabase Storage 接続後にアップロードできます。")
              }
              className="mt-3 w-full border border-white/20 py-2 text-xs text-white/70 hover:bg-white/5"
            >
              画像を選ぶ（デモ）
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminMediaPage() {
  return (
    <FacilityOwnerGate>
      <MediaGrid />
    </FacilityOwnerGate>
  );
}
