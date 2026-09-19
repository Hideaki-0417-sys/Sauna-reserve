"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FacilityOwnerGate } from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LpSlotId } from "@/lib/lp-slots";

type SlotRow = {
  id: LpSlotId;
  label: string;
  size: string;
  note: string;
  defaultUrl: string;
  defaultAlt: string;
  assetId: string | null;
  url: string;
  alt: string;
  isActive: boolean;
};

function MediaGrid() {
  const [slots, setSlots] = useState<SlotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/media");
      const json = (await res.json()) as { slots?: SlotRow[]; error?: string };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setSlots([]);
        return;
      }
      const next = json.slots || [];
      setSlots(next);
      setAlts(Object.fromEntries(next.map((s) => [s.id, s.alt || ""])));
    } catch {
      setError("読み込みに失敗しました。");
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload(slotId: LpSlotId, file: File) {
    setSavingId(slotId);
    setError("");
    try {
      const form = new FormData();
      form.set("slotId", slotId);
      form.set("file", file);
      form.set("alt", alts[slotId] || "");
      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "アップロードに失敗しました。");
        return;
      }
      await load();
    } catch {
      setError("アップロードに失敗しました。");
    } finally {
      setSavingId(null);
      const input = fileRefs.current[slotId];
      if (input) input.value = "";
    }
  }

  async function saveAlt(slotId: LpSlotId) {
    const slot = slots.find((s) => s.id === slotId);
    if (!slot?.url) {
      setError("先に画像をアップロードしてください。");
      return;
    }
    setSavingId(slotId);
    setError("");
    try {
      const res = await fetch("/api/admin/media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId,
          url: slot.url,
          alt: alts[slotId] || "",
          isActive: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "保存に失敗しました。");
        return;
      }
      await load();
    } catch {
      setError("保存に失敗しました。");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">LP画像</h1>
      <p className="mt-2 text-sm text-white/45">
        枠ごとに画像を保存するとLPに反映されます。
      </p>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {slots.map((slot) => {
          const preview = slot.url || slot.defaultUrl;
          return (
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

              <div className="mt-4 flex aspect-[16/10] items-center justify-center overflow-hidden border border-white/15 bg-black/30">
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview}
                    alt={alts[slot.id] || slot.defaultAlt}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <p className="text-center text-xs text-white/35">
                    画像枠
                    <br />
                    （未設定）
                  </p>
                )}
              </div>

              <div className="mt-3 space-y-3">
                <div>
                  <Label>代替テキスト</Label>
                  <Input
                    value={alts[slot.id] || ""}
                    onChange={(e) =>
                      setAlts((prev) => ({
                        ...prev,
                        [slot.id]: e.target.value,
                      }))
                    }
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
                <input
                  ref={(el) => {
                    fileRefs.current[slot.id] = el;
                  }}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(slot.id, file);
                  }}
                />
                <Button
                  type="button"
                  disabled={savingId === slot.id}
                  onClick={() => fileRefs.current[slot.id]?.click()}
                  className="w-full rounded-none bg-[#c4a574] text-xs text-black hover:bg-[#d4b884]"
                >
                  {savingId === slot.id ? "処理中…" : "画像をアップロード"}
                </Button>
                {slot.assetId ? (
                  <Button
                    type="button"
                    disabled={savingId === slot.id}
                    onClick={() => void saveAlt(slot.id)}
                    className="w-full rounded-none border border-white/20 bg-transparent text-xs text-white/80 hover:bg-white/5"
                  >
                    代替テキストだけ保存
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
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
