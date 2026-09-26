"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { ja } from "date-fns/locale";
import { ChevronDown, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useAdminSession } from "@/components/admin/role-gate";
import { canViewBookings } from "@/lib/roles";
import { tokyoToday } from "@/lib/booking/window";

type SlotRow = {
  label: string;
  startAt: string;
  startHm: string;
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

function slotKey(dayDate: string, startHm: string) {
  return `${dayDate}|${startHm}`;
}

function UpdatingOverlay({ label }: { label: string }) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-[1px]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-2 border border-[#c4a574]/40 bg-[#1a1714] px-4 py-3 text-sm text-[#e8d5b5] shadow-lg">
        <Loader2 className="size-4 animate-spin text-[#c4a574]" aria-hidden />
        {label}
      </div>
    </div>
  );
}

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
  const [busyLabel, setBusyLabel] = useState("更新中…");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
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
        if (!opts?.silent) setDays([]);
        return;
      }
      setDays(json.days || []);
      if (json.horizonDays != null) setHorizon(json.horizonDays);
      if (json.cutoffMinutes != null) setCutoff(json.cutoffMinutes);
      setSelected(new Set());
    } catch {
      setError("読み込みに失敗しました。");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [from]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedCount = selected.size;
  const selectedItems = useMemo(() => {
    const items: Array<{
      kind: "slot";
      slotDate: string;
      startAt: string;
      startHm: string;
    }> = [];
    for (const day of days) {
      for (const slot of day.slots) {
        const key = slotKey(day.date, slot.startHm);
        if (selected.has(key)) {
          items.push({
            kind: "slot",
            slotDate: day.date,
            startAt: slot.startAt,
            startHm: slot.startHm,
          });
        }
      }
    }
    return items;
  }, [days, selected]);

  function toggleExpand(date: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  function toggleSelect(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSelectDay(day: DayRow) {
    const keys = day.slots.map((s) => slotKey(day.date, s.startHm));
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = keys.every((k) => next.has(k));
      if (allOn) keys.forEach((k) => next.delete(k));
      else keys.forEach((k) => next.add(k));
      return next;
    });
  }

  async function toggleDay(day: DayRow) {
    if (!canEdit || busyKey) return;
    const key = `day:${day.date}`;
    const nextPublished = !day.isPublished;
    setBusyKey(key);
    setBusyLabel(nextPublished ? "日を公開しています…" : "日を停止しています…");
    setError("");
    try {
      const res = await fetch("/api/admin/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "day",
          slotDate: day.date,
          isPublished: nextPublished,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "更新に失敗しました。");
        return;
      }
      await load({ silent: true });
    } catch {
      setError("更新に失敗しました。");
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleSlot(day: DayRow, slot: SlotRow) {
    if (!canEdit || busyKey) return;
    const key = `slot:${day.date}|${slot.startHm}`;
    const nextPublished = !slot.isPublished;
    setBusyKey(key);
    setBusyLabel(
      nextPublished ? "枠を公開しています…" : "枠を停止しています…",
    );
    setError("");
    try {
      const res = await fetch("/api/admin/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "slot",
          slotDate: day.date,
          startAt: slot.startAt,
          startHm: slot.startHm,
          isPublished: nextPublished,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "更新に失敗しました。");
        return;
      }
      await load({ silent: true });
    } catch {
      setError("更新に失敗しました。");
    } finally {
      setBusyKey(null);
    }
  }

  async function bulkSet(isPublished: boolean) {
    if (!canEdit || busyKey || selectedItems.length === 0) return;
    setBusyKey("bulk");
    setBusyLabel(
      isPublished
        ? `${selectedItems.length}件を公開しています…`
        : `${selectedItems.length}件を停止しています…`,
    );
    setError("");
    try {
      const res = await fetch("/api/admin/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "bulk",
          isPublished,
          items: selectedItems,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "一括更新に失敗しました。");
        return;
      }
      await load({ silent: true });
    } catch {
      setError("一括更新に失敗しました。");
    } finally {
      setBusyKey(null);
    }
  }

  const fromDate = new Date(
    Number(from.slice(0, 4)),
    Number(from.slice(5, 7)) - 1,
    Number(from.slice(8, 10)),
  );
  const isBusy = !!busyKey;

  return (
    <div className="relative max-w-3xl">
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
          disabled={isBusy}
          className="inline-flex size-9 items-center justify-center border border-white/15 text-white/70 hover:border-white/30 disabled:opacity-40"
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
          disabled={isBusy}
          className="inline-flex size-9 items-center justify-center border border-white/15 text-white/70 hover:border-white/30 disabled:opacity-40"
          onClick={() =>
            setFrom(format(addDays(fromDate, 7), "yyyy-MM-dd"))
          }
        >
          <ChevronRight className="size-4" />
        </button>
        <button
          type="button"
          disabled={isBusy}
          className="ml-2 text-xs text-[#c4a574] hover:underline disabled:opacity-40"
          onClick={() => setFrom(format(tokyoToday(), "yyyy-MM-dd"))}
        >
          今日へ
        </button>
      </div>

      {canEdit && selectedCount > 0 ? (
        <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-2 border border-[#c4a574]/35 bg-[#1a1714] px-3 py-2.5">
          <p className="text-xs text-[#c4a574]">
            {selectedCount}件選択中
          </p>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void bulkSet(false)}
            className="inline-flex items-center gap-1.5 rounded-none border border-white/20 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5 disabled:opacity-40"
          >
            {busyKey === "bulk" ? (
              <Loader2 className="size-3 animate-spin" aria-hidden />
            ) : null}
            選択枠を停止
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void bulkSet(true)}
            className="inline-flex items-center gap-1.5 rounded-none bg-[#c4a574]/20 px-3 py-1.5 text-xs text-[#e8d5b5] hover:bg-[#c4a574]/30 disabled:opacity-40"
          >
            {busyKey === "bulk" ? (
              <Loader2 className="size-3 animate-spin" aria-hidden />
            ) : null}
            選択枠を公開
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setSelected(new Set())}
            className="ml-auto text-[11px] text-white/40 hover:text-white/70 disabled:opacity-40"
          >
            選択解除
          </button>
        </div>
      ) : null}

      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-white/40">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          読み込み中…
        </p>
      ) : (
        <div className="relative mt-6">
          {isBusy ? <UpdatingOverlay label={busyLabel} /> : null}
          <ul
            className={`space-y-2 ${isBusy ? "pointer-events-none select-none" : ""}`}
            aria-busy={isBusy}
          >
            {days.map((day) => {
              const d = new Date(
                Number(day.date.slice(0, 4)),
                Number(day.date.slice(5, 7)) - 1,
                Number(day.date.slice(8, 10)),
              );
              const open = expanded.has(day.date);
              const unpublishedSlots = day.slots.filter((s) => !s.isPublished)
                .length;
              const daySlotKeys = day.slots.map((s) =>
                slotKey(day.date, s.startHm),
              );
              const selectedInDay = daySlotKeys.filter((k) => selected.has(k))
                .length;
              const allDaySelected =
                daySlotKeys.length > 0 && selectedInDay === daySlotKeys.length;
              const dayBusy = busyKey === `day:${day.date}`;

              return (
                <li
                  key={day.date}
                  className={`overflow-hidden border transition-colors duration-200 ${
                    open
                      ? "border-[#c4a574]/40 bg-[#1c1812]"
                      : "border-white/10 bg-[#161616]"
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center gap-2 px-4 py-3 transition-colors duration-200 ${
                      open ? "bg-[#c4a574]/10" : ""
                    }`}
                  >
                    {canEdit ? (
                      <label
                        className="flex size-8 shrink-0 cursor-pointer items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={allDaySelected}
                          disabled={isBusy}
                          ref={(el) => {
                            if (el) {
                              el.indeterminate =
                                selectedInDay > 0 && !allDaySelected;
                            }
                          }}
                          onChange={() => toggleSelectDay(day)}
                          className="size-3.5 accent-[#c4a574]"
                          aria-label={`${format(d, "M月d日", { locale: ja })}の枠をすべて選択`}
                        />
                      </label>
                    ) : null}
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      aria-expanded={open}
                      onClick={() => toggleExpand(day.date)}
                    >
                      <ChevronDown
                        className={`size-4 shrink-0 text-white/50 transition-transform duration-200 ${
                          open ? "rotate-0 text-[#c4a574]" : "-rotate-90"
                        }`}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <p
                          className={`text-sm transition-colors ${
                            open ? "font-medium text-[#e8d5b5]" : "text-white"
                          }`}
                        >
                          {format(d, "M月d日（E）", { locale: ja })}
                        </p>
                        <p className="mt-0.5 text-[11px] text-white/40">
                          {day.isPublished
                            ? unpublishedSlots > 0
                              ? `公開中 · 枠停止 ${unpublishedSlots}件`
                              : "公開中"
                            : "日ごと受付停止"}
                          {selectedInDay > 0
                            ? ` · 選択 ${selectedInDay}`
                            : ""}
                        </p>
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit || isBusy}
                      onClick={() => void toggleDay(day)}
                      className={`inline-flex items-center gap-1.5 rounded-none px-3 py-1.5 text-xs ${
                        day.isPublished
                          ? "border border-white/20 text-white/70 hover:bg-white/5"
                          : "bg-amber-500/20 text-amber-100"
                      } disabled:opacity-40`}
                    >
                      {dayBusy ? (
                        <Loader2 className="size-3 animate-spin" aria-hidden />
                      ) : null}
                      {dayBusy
                        ? "更新中…"
                        : day.isPublished
                          ? "日を停止"
                          : "日を公開"}
                    </button>
                  </div>

                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                      open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <ul className="divide-y divide-white/5 border-t border-white/10 bg-black/20">
                        {day.slots.map((slot) => {
                          const key = slotKey(day.date, slot.startHm);
                          const checked = selected.has(key);
                          const slotBusy =
                            busyKey === `slot:${day.date}|${slot.startHm}`;
                          return (
                            <li
                              key={key}
                              className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                                checked ? "bg-[#c4a574]/8" : ""
                              } ${slotBusy ? "bg-[#c4a574]/12" : ""}`}
                            >
                              {canEdit ? (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isBusy}
                                  onChange={() => toggleSelect(key)}
                                  className="size-3.5 shrink-0 accent-[#c4a574]"
                                  aria-label={`${slot.label}を選択`}
                                />
                              ) : null}
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-white/85">
                                  {slot.label}
                                </p>
                                <p className="text-[10px] text-white/35">
                                  {slotBusy
                                    ? "更新中…"
                                    : !day.isPublished
                                      ? "日が停止中"
                                      : slot.isPublished
                                        ? "公開"
                                        : "受付停止"}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={
                                  !canEdit || !day.isPublished || isBusy
                                }
                                onClick={() => void toggleSlot(day, slot)}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-none px-3 py-1.5 text-xs disabled:opacity-40 ${
                                  slot.isPublished
                                    ? "border border-white/15 text-white/60 hover:bg-white/5"
                                    : "bg-white/10 text-white/80"
                                }`}
                              >
                                {slotBusy ? (
                                  <Loader2
                                    className="size-3 animate-spin"
                                    aria-hidden
                                  />
                                ) : null}
                                {slotBusy
                                  ? "更新中…"
                                  : slot.isPublished
                                    ? "枠を停止"
                                    : "枠を公開"}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function AdminSlotsPage() {
  return <SlotsPanel />;
}
