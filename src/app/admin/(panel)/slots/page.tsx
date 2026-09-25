"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, format } from "date-fns";
import { ja } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAdminSession } from "@/components/admin/role-gate";
import { canViewBookings } from "@/lib/roles";
import { tokyoToday } from "@/lib/booking/window";

type SlotRow = {
  label: string;
  startAt: string;
  endAt: string;
  isPublished: boolean;
  dayPublished: boolean;
  slotPublished: boolean;
  masterId: string | null;
};

type DayRow = {
  date: string;
  isPublished: boolean;
  dayMasterId: string | null;
  slots: SlotRow[];
};

function SlotsPanel() {
  const session = useAdminSession();
  const canEdit = session ? canViewBookings(session.role) : false;
  const [from, setFrom] = useState(() => format(tokyoToday(), "yyyy-MM-dd"));
  const [days, setDays] = useState<DayRow[]>([]);
  const [horizon, setHorizon] = useState(14);
  const [cutoff, setCutoff] = useState(15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/slots?from=${encodeURIComponent(from)}&days=15`,
      );
      const json = (await res.json()) as {
        days?: DayRow[];
        horizonDays?: number;
        cutoffMinutes?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setDays([]);
        return;
      }
      setDays(json.days || []);
      if (json.horizonDays != null) setHorizon(json.horizonDays);
      if (json.cutoffMinutes != null) setCutoff(json.cutoffMinutes);
    } catch {
      setError("読み込みに失敗しました。");
    } finally {
      setLoading(false);
    }
  }, [from]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleDay(day: DayRow) {
    if (!canEdit || busyKey) return;
    const key = `day:${day.date}`;
    setBusyKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "day",
          slotDate: day.date,
          isPublished: !day.isPublished,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "更新に失敗しました。");
        return;
      }
      await load();
    } catch {
      setError("更新に失敗しました。");
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleSlot(day: DayRow, slot: SlotRow) {
    if (!canEdit || busyKey) return;
    const key = `slot:${slot.startAt}`;
    setBusyKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "slot",
          slotDate: day.date,
          startAt: slot.startAt,
          isPublished: !slot.isPublished,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "更新に失敗しました。");
        return;
      }
      await load();
    } catch {
      setError("更新に失敗しました。");
    } finally {
      setBusyKey(null);
    }
  }

  const fromDate = new Date(
    Number(from.slice(0, 4)),
    Number(from.slice(5, 7)) - 1,
    Number(from.slice(8, 10)),
  );

  return (
    <div className="max-w-3xl">
      <div>
        <h1 className="font-serif text-3xl text-white">予約枠公開</h1>
        <p className="mt-2 text-sm text-white/45">
          日単位・時間枠単位で公開／受付停止を切り替えます。停止中の枠は顧客画面で「受付停止」と表示され、予約できません。
        </p>
        <p className="mt-2 text-xs text-white/35">
          受付期間: 本日〜+{horizon}日 · 締切: 開始{cutoff}分前（施設設定）
        </p>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex items-center gap-2">
        <button
          type="button"
          aria-label="前の期間"
          className="inline-flex size-9 items-center justify-center border border-white/15 text-white/70 hover:border-white/30"
          onClick={() =>
            setFrom(format(addDays(fromDate, -7), "yyyy-MM-dd"))
          }
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="min-w-[10rem] text-center text-sm text-white/70">
          {format(fromDate, "M月d日", { locale: ja })} 〜
        </p>
        <button
          type="button"
          aria-label="次の期間"
          className="inline-flex size-9 items-center justify-center border border-white/15 text-white/70 hover:border-white/30"
          onClick={() =>
            setFrom(format(addDays(fromDate, 7), "yyyy-MM-dd"))
          }
        >
          <ChevronRight className="size-4" />
        </button>
        <button
          type="button"
          className="ml-2 text-xs text-[#c4a574] hover:underline"
          onClick={() => setFrom(format(tokyoToday(), "yyyy-MM-dd"))}
        >
          今日へ
        </button>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-white/40">読み込み中…</p>
      ) : (
        <ul className="mt-6 space-y-2">
          {days.map((day) => {
            const d = new Date(
              Number(day.date.slice(0, 4)),
              Number(day.date.slice(5, 7)) - 1,
              Number(day.date.slice(8, 10)),
            );
            const open = expanded === day.date;
            const unpublishedSlots = day.slots.filter((s) => !s.isPublished)
              .length;
            return (
              <li
                key={day.date}
                className="border border-white/10 bg-[#161616]"
              >
                <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <button
                    type="button"
                    className="flex-1 text-left"
                    onClick={() =>
                      setExpanded((v) => (v === day.date ? null : day.date))
                    }
                  >
                    <p className="text-sm text-white">
                      {format(d, "M月d日（E）", { locale: ja })}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/40">
                      {day.isPublished
                        ? unpublishedSlots > 0
                          ? `公開中 · 枠停止 ${unpublishedSlots}件`
                          : "公開中"
                        : "日ごと受付停止"}
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit || busyKey === `day:${day.date}`}
                    onClick={() => void toggleDay(day)}
                    className={`rounded-none px-3 py-1.5 text-xs ${
                      day.isPublished
                        ? "border border-white/20 text-white/70 hover:bg-white/5"
                        : "bg-amber-500/20 text-amber-100"
                    } disabled:opacity-40`}
                  >
                    {day.isPublished ? "日を停止" : "日を公開"}
                  </button>
                </div>
                {open ? (
                  <ul className="border-t border-white/10 divide-y divide-white/5">
                    {day.slots.map((slot) => (
                      <li
                        key={slot.startAt}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div>
                          <p className="text-sm text-white/85">{slot.label}</p>
                          <p className="text-[10px] text-white/35">
                            {!day.isPublished
                              ? "日が停止中"
                              : slot.isPublished
                                ? "公開"
                                : "受付停止"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={
                            !canEdit ||
                            !day.isPublished ||
                            busyKey === `slot:${slot.startAt}`
                          }
                          onClick={() => void toggleSlot(day, slot)}
                          className={`rounded-none px-3 py-1.5 text-xs disabled:opacity-40 ${
                            slot.isPublished
                              ? "border border-white/15 text-white/60 hover:bg-white/5"
                              : "bg-white/10 text-white/80"
                          }`}
                        >
                          {slot.isPublished ? "枠を停止" : "枠を公開"}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function AdminSlotsPage() {
  return <SlotsPanel />;
}
