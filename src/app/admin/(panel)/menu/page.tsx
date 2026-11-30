"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FacilityOwnerGate } from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";
import { formatYen } from "@/lib/booking/pricing";
import type { MenuItem } from "@/types/database";

type Draft = {
  id?: string;
  name: string;
  description: string;
  price_yen: number;
  category: "food" | "drink";
  is_active: boolean;
  sort_order: number;
  image_url: string;
  airpay_payment_url: string;
};

function blank(): Draft {
  return {
    name: "",
    description: "",
    price_yen: 0,
    category: "drink",
    is_active: true,
    sort_order: 0,
    image_url: "",
    airpay_payment_url: "",
  };
}

function MenuBody() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(blank());
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/menu");
      const json = (await res.json()) as { items?: MenuItem[]; error?: string };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setItems([]);
        return;
      }
      setItems(json.items || []);
    } catch {
      setError("読み込みに失敗しました。");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startNew() {
    setEditingId("new");
    setDraft({
      ...blank(),
      sort_order: items.length + 1,
    });
  }

  function startEdit(item: MenuItem) {
    setEditingId(item.id);
    setDraft({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price_yen: item.price_yen,
      category: item.category,
      is_active: item.is_active,
      sort_order: item.sort_order,
      image_url: item.image_url || "",
      airpay_payment_url: item.airpay_payment_url || "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(blank());
  }

  async function save() {
    if (!draft.name.trim()) {
      setError("名称を入力してください。");
      return;
    }
    const airpay = parseAirpayPaymentUrl(draft.airpay_payment_url);
    if (airpay.error) {
      setError(airpay.error);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: draft.name.trim(),
        description: draft.description,
        price_yen: Number(draft.price_yen) || 0,
        category: draft.category,
        is_active: draft.is_active,
        sort_order: Number(draft.sort_order) || 0,
        image_url: draft.image_url || "",
        airpay_payment_url: airpay.url,
      };
      const res =
        editingId === "new"
          ? await fetch("/api/admin/menu", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          : await fetch(`/api/admin/menu/${editingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
      const json = (await res.json()) as {
        item?: MenuItem;
        error?: string;
        warning?: string;
      };
      if (!res.ok) {
        setError(json.error || "保存に失敗しました。");
        return;
      }
      if (json.warning) {
        setError(json.warning);
      }
      if (editingId === "new" && json.item) {
        startEdit(json.item);
        await load();
        return;
      }
      cancelEdit();
      await load();
    } catch {
      setError("保存に失敗しました。");
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(file: File) {
    if (!editingId || editingId === "new") {
      setError("先にメニューを保存してから画像をアップロードしてください。");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch(`/api/admin/menu/${editingId}/upload`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { item?: MenuItem; error?: string };
      if (!res.ok) {
        setError(json.error || "アップロードに失敗しました。");
        return;
      }
      if (json.item) {
        setDraft((d) => ({ ...d, image_url: json.item?.image_url || "" }));
      }
      await load();
    } catch {
      setError("アップロードに失敗しました。");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(id: string) {
    if (!window.confirm("このメニューを削除しますか？")) return;
    const res = await fetch(`/api/admin/menu/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "削除に失敗しました。");
      return;
    }
    if (editingId === id) cancelEdit();
    await load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-white">フード・ドリンク</h1>
          <p className="mt-2 text-sm text-white/45">
            `/menu` に公開されます（現地払い・予約不要）。LPトップには掲載しません。
          </p>
        </div>
        <Button
          type="button"
          onClick={startNew}
          className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
        >
          新規追加
        </Button>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      {editingId ? (
        <div className="mt-8 space-y-4 border border-white/15 bg-[#161616] p-5">
          <p className="text-xs tracking-wider text-[#c4a574]">
            {editingId === "new" ? "新規メニュー" : "メニュー編集"}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Label>名称</Label>
              <Input
                value={draft.name}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, name: e.target.value }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div>
              <Label>区分</Label>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    category: e.target.value as "food" | "drink",
                  }))
                }
                className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
              >
                <option value="drink">ドリンク</option>
                <option value="food">フード</option>
              </select>
            </div>
            <div>
              <Label>価格（円）</Label>
              <Input
                type="number"
                min={0}
                value={draft.price_yen}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    price_yen: Number(e.target.value) || 0,
                  }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <Label>説明</Label>
              <Input
                value={draft.description}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, description: e.target.value }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div>
              <Label>表示順</Label>
              <Input
                type="number"
                value={draft.sort_order}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    sort_order: Number(e.target.value) || 0,
                  }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, is_active: e.target.checked }))
                }
                className="size-4 accent-[#c4a574]"
              />
              有効
            </label>
          </div>

          <div className="border border-white/10 bg-black/20 p-4">
            <Label>画像</Label>
            <div className="mt-3 flex flex-wrap items-start gap-4">
              <div className="flex size-28 items-center justify-center overflow-hidden border border-white/15 bg-black/40">
                {draft.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.image_url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-white/30">未設定</span>
                )}
              </div>
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadImage(file);
                  }}
                />
                <Button
                  type="button"
                  disabled={uploading || editingId === "new"}
                  onClick={() => fileRef.current?.click()}
                  className="rounded-none border border-white/20 bg-transparent text-xs text-white/80 hover:bg-white/5"
                >
                  {uploading
                    ? "アップロード中…"
                    : editingId === "new"
                      ? "保存後に画像追加可"
                      : "画像をアップロード"}
                </Button>
                <p className="text-[11px] text-white/35">
                  新規は一度保存してから画像を追加できます。
                </p>
              </div>
            </div>
          </div>

          <div>
            <Label>Airペイ オンライン決済URL</Label>
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              value={draft.airpay_payment_url}
              onChange={(e) =>
                setDraft((d) => ({ ...d, airpay_payment_url: e.target.value }))
              }
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
            <p className="mt-2 text-[11px] leading-relaxed text-white/45">
              Airペイ管理画面の『オンライン決済』から発行した決済リンクURLを貼り付けてください。購入者が決済ボタンを押すとこのURLが別タブで開きます。
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
            >
              {saving ? "保存中…" : "保存"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={cancelEdit}
              className="rounded-none border-white/20"
            >
              閉じる
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-8 divide-y divide-white/10 border border-white/10">
        {!loading && items.length === 0 ? (
          <p className="px-4 py-8 text-sm text-white/40">
            メニューがありません。初期シードがあればここに表示されます。
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 bg-[#121212] px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="size-14 shrink-0 overflow-hidden border border-white/10 bg-black/40">
                  {item.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] tracking-wider text-white/35">
                    {item.category === "food" ? "フード" : "ドリンク"}
                    {item.is_active ? "" : " · 非表示"}
                  </p>
                  <p className="mt-0.5 text-sm text-white">{item.name}</p>
                  {item.description ? (
                    <p className="mt-1 text-xs text-white/45">
                      {item.description}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-white/70">
                  {formatYen(item.price_yen)}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="border border-white/20 px-3 py-1.5 text-xs text-white/70 hover:bg-white/5"
                >
                  編集
                </button>
                <button
                  type="button"
                  onClick={() => void remove(item.id)}
                  className="border border-white/20 px-3 py-1.5 text-xs text-red-300/70 hover:bg-white/5"
                >
                  削除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function AdminMenuPage() {
  return (
    <FacilityOwnerGate>
      <MenuBody />
    </FacilityOwnerGate>
  );
}
