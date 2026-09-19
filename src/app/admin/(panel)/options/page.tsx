"use client";

import { useEffect, useState } from "react";
import {
  FacilityOwnerGate,
  useAdminSession,
} from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  newOptionId,
  type ExperienceOption,
} from "@/lib/booking/experience-options";
import { canManageFacility } from "@/lib/roles";

function OptionsForm() {
  const session = useAdminSession();
  const canEdit = session ? canManageFacility(session.role) : false;
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<ExperienceOption[]>([]);
  const [snapshot, setSnapshot] = useState<ExperienceOption[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const locked = !editing;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/options");
        const json = (await res.json()) as {
          options?: ExperienceOption[];
          error?: string;
          warning?: string;
        };
        if (!res.ok) {
          setError(json.error || "読み込みに失敗しました。");
          return;
        }
        const loaded = json.options || [];
        setRows(loaded);
        setSnapshot(loaded.map((r) => ({ ...r })));
        if (json.warning) setError(json.warning);
      } catch {
        setError("読み込みに失敗しました。");
      }
    })();
  }, []);

  function startEdit() {
    setSnapshot(rows.map((r) => ({ ...r })));
    setEditing(true);
  }

  function cancelEdit() {
    setRows(snapshot.map((r) => ({ ...r })));
    setEditing(false);
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/options", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options: rows }),
      });
      const json = (await res.json()) as {
        options?: ExperienceOption[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "保存に失敗しました。");
        return;
      }
      const next = json.options || rows;
      setRows(next);
      setSnapshot(next.map((r) => ({ ...r })));
      setEditing(false);
    } catch {
      setError("保存に失敗しました。");
    } finally {
      setSaving(false);
    }
  }

  function addRow(category: "アロマ" | "水着") {
    const blank: ExperienceOption =
      category === "アロマ"
        ? {
            id: newOptionId(),
            name: "新しい香り",
            category: "アロマ",
            price_yen: 0,
            is_active: true,
            tagline: "",
            description: "",
            notes: "",
            image: "/images/aroma-citrus-v2.png",
          }
        : {
            id: newOptionId(),
            name: "水着レンタル",
            category: "水着",
            price_yen: 1000,
            is_active: true,
            swim_kind: "rental",
            description: "",
          };
    setRows((prev) => [...prev, blank]);
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function patch(id: string, next: Partial<ExperienceOption>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...next } : r)),
    );
  }

  return (
    <div>
      <div>
        <h1 className="font-serif text-3xl text-white">体験オプション</h1>
        <p className="mt-2 text-sm text-white/45">
          アロマ・水着の増減ができます。保存すると予約画面の選択肢に反映されます。
        </p>
      </div>
      {!canEdit ? (
        <p className="mt-3 text-xs text-amber-200/70">
          現場スタッフアカウントでは編集できません。
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-8 space-y-4">
        {rows.map((row) => (
          <fieldset
            key={row.id}
            disabled={locked}
            className="space-y-3 border border-white/10 bg-[#161616] p-4 disabled:opacity-55"
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem_7rem_auto_auto]">
              <div>
                <Label>名称</Label>
                <Input
                  value={row.name}
                  onChange={(e) => patch(row.id, { name: e.target.value })}
                  className="mt-2 rounded-none border-white/20 bg-black/40"
                />
              </div>
              <div>
                <Label>区分</Label>
                <select
                  value={row.category}
                  onChange={(e) => {
                    const category = e.target.value;
                    patch(row.id, {
                      category,
                      swim_kind: category === "水着" ? "rental" : null,
                    });
                  }}
                  className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-2 text-sm text-white"
                >
                  <option value="アロマ">アロマ</option>
                  <option value="水着">水着</option>
                </select>
              </div>
              <div>
                <Label>料金（円）</Label>
                <Input
                  type="number"
                  value={row.price_yen}
                  onChange={(e) =>
                    patch(row.id, { price_yen: Number(e.target.value) })
                  }
                  className="mt-2 rounded-none border-white/20 bg-black/40"
                />
              </div>
              <label className="flex items-end gap-2 pb-2 text-sm text-white/70">
                <input
                  type="checkbox"
                  checked={row.is_active}
                  onChange={(e) =>
                    patch(row.id, { is_active: e.target.checked })
                  }
                  className="size-4 accent-[#c4a574]"
                />
                有効
              </label>
              <div className="flex items-end">
                <Button
                  type="button"
                  disabled={locked}
                  onClick={() => removeRow(row.id)}
                  className="rounded-none border border-red-400/40 bg-transparent text-red-200/90 hover:bg-red-500/10 disabled:opacity-40"
                >
                  削除
                </Button>
              </div>
            </div>

            {row.category === "アロマ" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>キャッチコピー</Label>
                  <Input
                    value={row.tagline || ""}
                    onChange={(e) =>
                      patch(row.id, { tagline: e.target.value })
                    }
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
                <div>
                  <Label>ノート（香りの成分など）</Label>
                  <Input
                    value={row.notes || ""}
                    onChange={(e) => patch(row.id, { notes: e.target.value })}
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>説明文</Label>
                  <Textarea
                    value={row.description || ""}
                    onChange={(e) =>
                      patch(row.id, { description: e.target.value })
                    }
                    rows={2}
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>画像パス（public 配下）</Label>
                  <Input
                    value={row.image || ""}
                    onChange={(e) => patch(row.id, { image: e.target.value })}
                    placeholder="/images/aroma-xxx.png"
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
              </div>
            ) : null}
          </fieldset>
        ))}
      </div>

      {!locked ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => addRow("アロマ")}
            className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5"
          >
            アロマを追加
          </Button>
          <Button
            type="button"
            onClick={() => addRow("水着")}
            className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5"
          >
            水着オプションを追加
          </Button>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {!editing ? (
          <Button
            type="button"
            disabled={!canEdit}
            onClick={startEdit}
            className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5 disabled:opacity-40"
          >
            編集
          </Button>
        ) : (
          <>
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
              onClick={cancelEdit}
              className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5"
            >
              キャンセル
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminOptionsPage() {
  return (
    <FacilityOwnerGate>
      <OptionsForm />
    </FacilityOwnerGate>
  );
}
