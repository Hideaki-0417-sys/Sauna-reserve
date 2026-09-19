"use client";

import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BookingListItem } from "@/lib/booking/shared";
import { formatYen } from "@/lib/booking/pricing";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function AdminBookingsPage() {
  const [rows, setRows] = useState<BookingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [nameQuery, setNameQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [aromaFilter, setAromaFilter] = useState("all");
  const [swimFilter, setSwimFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visitedFilter, setVisitedFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/bookings");
      const json = (await res.json()) as {
        bookings?: BookingListItem[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(json.error || "読み込みに失敗しました。");
        setRows([]);
        return;
      }
      setRows(json.bookings || []);
    } catch {
      setLoadError("読み込みに失敗しました。");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows
      .filter((r) => {
        if (nameQuery && !r.name.includes(nameQuery.trim())) return false;
        if (dateFilter && r.date !== dateFilter) return false;
        if (aromaFilter !== "all" && r.aroma !== aromaFilter) return false;
        if (swimFilter !== "all" && r.swim !== swimFilter) return false;
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (visitedFilter === "yes" && !r.visited) return false;
        if (visitedFilter === "no" && r.visited) return false;
        return true;
      })
      .sort((a, b) =>
        a.date === b.date
          ? a.time.localeCompare(b.time)
          : a.date.localeCompare(b.date),
      );
  }, [
    rows,
    nameQuery,
    dateFilter,
    aromaFilter,
    swimFilter,
    statusFilter,
    visitedFilter,
  ]);

  async function patch(id: string, next: Partial<BookingListItem>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...next } : r)));
    const current = rows.find((r) => r.id === id);
    const merged = { ...current, ...next };
    try {
      await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          visited: merged.visited,
          aromaChecked: merged.aromaChecked,
          swimChecked: merged.swimChecked,
          memo: merged.memo,
        }),
      });
    } catch {
      // keep optimistic UI
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">予約一覧</h1>
      <p className="mt-2 text-sm text-white/45">
        Supabase の予約データ（本日以降）。予約画面の空き状況と共有しています。
      </p>

      {loadError ? (
        <p className="mt-4 text-sm text-red-300/90">{loadError}</p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="xl:col-span-2">
          <Label>お名前検索</Label>
          <Input
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            placeholder="山田"
            className="mt-2 rounded-none border-white/20 bg-black/40"
          />
        </div>
        <div>
          <Label>日付</Label>
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="mt-2 rounded-none border-white/20 bg-black/40"
          />
        </div>
        <div>
          <Label>アロマ</Label>
          <select
            value={aromaFilter}
            onChange={(e) => setAromaFilter(e.target.value)}
            className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
          >
            <option value="all">すべて</option>
            <option value="シトラス">シトラス</option>
            <option value="ウッディ">ウッディ</option>
            <option value="フローラル">フローラル</option>
          </select>
        </div>
        <div>
          <Label>水着</Label>
          <select
            value={swimFilter}
            onChange={(e) => setSwimFilter(e.target.value)}
            className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
          >
            <option value="all">すべて</option>
            <option value="rental">レンタル</option>
            <option value="bring">持参</option>
          </select>
        </div>
        <div>
          <Label>状態</Label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
          >
            <option value="all">すべて</option>
            <option value="confirmed">確定</option>
            <option value="cancelled">キャンセル</option>
            <option value="held">仮押さえ</option>
          </select>
        </div>
        <div>
          <Label>来店</Label>
          <select
            value={visitedFilter}
            onChange={(e) => setVisitedFilter(e.target.value)}
            className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
          >
            <option value="all">すべて</option>
            <option value="yes">来店済</option>
            <option value="no">未来店</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setNameQuery("");
            setDateFilter("");
            setAromaFilter("all");
            setSwimFilter("all");
            setStatusFilter("all");
            setVisitedFilter("all");
          }}
          className="border border-white/20 px-3 py-1.5 text-xs text-white/60 hover:bg-white/5"
        >
          絞り込みをクリア
        </button>
        <button
          type="button"
          onClick={() => void load()}
          className="border border-white/20 px-3 py-1.5 text-xs text-white/60 hover:bg-white/5"
        >
          再読み込み
        </button>
        <p className="self-center text-xs text-white/35">
          {filtered.length}件表示
        </p>
      </div>

      <div className="mt-6 divide-y divide-white/10 border border-white/10">
        {filtered.length === 0 && !loading ? (
          <p className="px-4 py-8 text-sm text-white/40">
            該当する予約がありません。デモデータを入れる場合は
            seed_demo_bookings.sql を実行してください。
          </p>
        ) : (
          filtered.map((r) => {
            const open = openId === r.id;
            return (
              <div key={r.id} className="bg-[#121212]">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : r.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.03]"
                >
                  <span
                    className={`text-white/40 transition ${open ? "rotate-90" : ""}`}
                    aria-hidden
                  >
                    ›
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white">
                      <span className="text-[#c4a574]/90">
                        {format(parseISO(r.date), "M月d日（E）", {
                          locale: ja,
                        })}
                      </span>{" "}
                      {r.time}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-white/50">
                      {r.name} · {r.guests}名 · {r.aroma} ·{" "}
                      {r.swim === "rental" ? "水着レンタル" : "水着持参"}
                      {r.visited ? " · 来店済" : ""}
                      {r.status === "cancelled" ? " · キャンセル" : ""}
                      {r.status === "held" ? " · 仮押さえ" : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm text-white/70">
                    {formatYen(r.total)}
                  </span>
                </button>

                {open ? (
                  <div className="border-t border-white/10 bg-[#0f0f0f] px-4 py-4 md:px-8">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="checkbox"
                          checked={r.visited}
                          onChange={(e) =>
                            void patch(r.id, { visited: e.target.checked })
                          }
                          className="size-4 accent-[#c4a574]"
                        />
                        来店あり
                      </label>
                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="checkbox"
                          checked={r.aromaChecked}
                          onChange={(e) =>
                            void patch(r.id, { aromaChecked: e.target.checked })
                          }
                          className="size-4 accent-[#c4a574]"
                        />
                        アロマ準備OK（{r.aroma}）
                      </label>
                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="checkbox"
                          checked={r.swimChecked}
                          onChange={(e) =>
                            void patch(r.id, { swimChecked: e.target.checked })
                          }
                          className="size-4 accent-[#c4a574]"
                        />
                        水着確認OK（
                        {r.swim === "rental" ? "レンタル" : "持参"}）
                      </label>
                    </div>
                    <div className="mt-4 max-w-xl">
                      <Label>メモ</Label>
                      <Textarea
                        value={r.memo}
                        onChange={(e) =>
                          void patch(r.id, { memo: e.target.value })
                        }
                        rows={3}
                        placeholder="受付メモ・特記事項"
                        className="mt-2 rounded-none border-white/20 bg-black/40"
                      />
                      <p className="mt-2 text-[11px] text-white/30">
                        変更は Supabase の bookings に保存されます。
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
