"use client";

import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BookingListItem, EventListGroup } from "@/lib/booking/shared";
import { formatYen } from "@/lib/booking/pricing";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bookingCalendarEvent, googleCalendarAddUrl } from "@/lib/calendar/ics";

type Tab = "sauna" | "event";

export default function AdminBookingsPage() {
  const [tab, setTab] = useState<Tab>("sauna");
  const [rows, setRows] = useState<BookingListItem[]>([]);
  const [events, setEvents] = useState<EventListGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const [openGuestId, setOpenGuestId] = useState<string | null>(null);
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
        events?: EventListGroup[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(json.error || "読み込みに失敗しました。");
        setRows([]);
        setEvents([]);
        return;
      }
      setRows(json.bookings || []);
      setEvents(json.events || []);
    } catch {
      setLoadError("読み込みに失敗しました。");
      setRows([]);
      setEvents([]);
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
        if (nameQuery && !r.name.includes(nameQuery.trim()) && !(r.bookingNumber || "").includes(nameQuery.trim())) return false;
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

  const filteredEvents = useMemo(() => {
    return events
      .map((ev) => {
        const bookings = ev.bookings.filter((r) => {
          if (nameQuery && !r.name.includes(nameQuery.trim()) && !(r.bookingNumber || "").includes(nameQuery.trim())) return false;
          if (statusFilter !== "all" && r.status !== statusFilter) return false;
          if (visitedFilter === "yes" && !r.visited) return false;
          if (visitedFilter === "no" && r.visited) return false;
          return true;
        });
        if (dateFilter && ev.date && ev.date !== dateFilter) return null;
        if (nameQuery && bookings.length === 0 && !ev.title.includes(nameQuery)) {
          return null;
        }
        return { ...ev, bookings };
      })
      .filter((ev): ev is EventListGroup => ev !== null)
      .sort((a, b) => (a.startAt || "").localeCompare(b.startAt || ""));
  }, [events, nameQuery, dateFilter, statusFilter, visitedFilter]);

  async function patch(id: string, next: Partial<BookingListItem>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...next } : r)));
    setEvents((prev) =>
      prev.map((ev) => ({
        ...ev,
        bookings: ev.bookings.map((r) =>
          r.id === id ? { ...r, ...next } : r,
        ),
      })),
    );

    const current =
      rows.find((r) => r.id === id) ||
      events.flatMap((e) => e.bookings).find((r) => r.id === id);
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

  async function cancelBooking(id: string) {
    if (
      !window.confirm(
        "この予約をキャンセルしますか？枠が空き、お客様側もキャンセル済みになります。",
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "cancel" }),
      });
      const json = (await res.json()) as {
        booking?: BookingListItem;
        error?: string;
      };
      if (!res.ok) {
        window.alert(json.error || "キャンセルに失敗しました。");
        return;
      }
      const nextStatus = json.booking?.status || "cancelled";
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: nextStatus } : r,
        ),
      );
      setEvents((prev) =>
        prev.map((ev) => ({
          ...ev,
          bookings: ev.bookings.map((r) =>
            r.id === id ? { ...r, status: nextStatus } : r,
          ),
        })),
      );
    } catch {
      window.alert("キャンセルに失敗しました。");
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">予約一覧</h1>
      <p className="mt-2 text-sm text-white/45">
        サウナ通常枠と、お知らせ連動のイベント予約を分けて管理します。
      </p>

      <div className="mt-6 flex gap-2 border-b border-white/10 pb-0">
        {(
          [
            { id: "sauna" as const, label: "サウナ" },
            { id: "event" as const, label: "イベント" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2 text-sm transition ${
              tab === t.id
                ? "border-[#c4a574] text-[#c4a574]"
                : "border-transparent text-white/50 hover:text-white/80"
            }`}
          >
            {t.label}
            <span className="ml-2 text-[11px] text-white/35">
              {t.id === "sauna" ? filtered.length : filteredEvents.length}
            </span>
          </button>
        ))}
      </div>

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
        {tab === "sauna" ? (
          <>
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
          </>
        ) : null}
        <div>
          <Label>状態</Label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
          >
            <option value="all">すべて</option>
            <option value="confirmed">本予約</option>
            <option value="provisional">仮予約</option>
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
      </div>

      {tab === "sauna" ? (
        <SaunaList
          loading={loading}
          filtered={filtered}
          openId={openId}
          setOpenId={setOpenId}
          patch={patch}
          onCancel={cancelBooking}
        />
      ) : (
        <EventList
          loading={loading}
          events={filteredEvents}
          openEventId={openEventId}
          setOpenEventId={setOpenEventId}
          openGuestId={openGuestId}
          setOpenGuestId={setOpenGuestId}
          patch={patch}
          onCancel={cancelBooking}
        />
      )}
    </div>
  );
}

function SaunaList({
  loading,
  filtered,
  openId,
  setOpenId,
  patch,
  onCancel,
}: {
  loading: boolean;
  filtered: BookingListItem[];
  openId: string | null;
  setOpenId: (id: string | null) => void;
  patch: (id: string, next: Partial<BookingListItem>) => void;
  onCancel: (id: string) => void;
}) {
  return (
    <div className="mt-6 divide-y divide-white/10 border border-white/10">
      {filtered.length === 0 && !loading ? (
        <p className="px-4 py-8 text-sm text-white/40">
          該当するサウナ予約がありません。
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
                      {format(parseISO(r.date), "M月d日（E）", { locale: ja })}
                    </span>{" "}
                    {r.time}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-white/50">
                    {r.bookingNumber ? `${r.bookingNumber} · ` : ""}
                    {r.name} · {r.guests}名 · {r.aroma} ·{" "}
                    {r.swim === "rental" ? "水着レンタル" : "水着持参"}
                    {r.visited ? " · 来店済" : ""}
                    {r.status === "cancelled" ? " · キャンセル" : ""}
                    {r.status === "provisional" ? " · 仮予約" : ""}
                    {r.status === "held" ? " · 仮押さえ" : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm text-white/70">
                  {formatYen(r.total)}
                </span>
              </button>

              {open ? (
                <div className="border-t border-white/10 bg-[#0f0f0f] px-4 py-4 md:px-8">
                  <GuestChecks
                    r={r}
                    patch={patch}
                    showAromaSwim
                    onCancel={onCancel}
                  />
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}

function EventList({
  loading,
  events,
  openEventId,
  setOpenEventId,
  openGuestId,
  setOpenGuestId,
  patch,
  onCancel,
}: {
  loading: boolean;
  events: EventListGroup[];
  openEventId: string | null;
  setOpenEventId: (id: string | null) => void;
  openGuestId: string | null;
  setOpenGuestId: (id: string | null) => void;
  patch: (id: string, next: Partial<BookingListItem>) => void;
  onCancel: (id: string) => void;
}) {
  return (
    <div className="mt-6 divide-y divide-white/10 border border-white/10">
      {events.length === 0 && !loading ? (
        <p className="px-4 py-8 text-sm text-white/40">
          イベントがありません。お知らせで「予約導線」と日時を保存するとここに表示されます。
        </p>
      ) : (
        events.map((ev) => {
          const open = openEventId === ev.id;
          const confirmed = ev.bookings.filter(
            (b) => b.status === "confirmed" || b.status === "held",
          ).length;
          return (
            <div key={ev.id} className="bg-[#121212]">
              <button
                type="button"
                onClick={() => setOpenEventId(open ? null : ev.id)}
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
                      {ev.recurrenceLabel
                        ? ev.recurrenceLabel
                        : ev.date
                          ? format(parseISO(ev.date), "M月d日（E）", {
                              locale: ja,
                            })
                          : "日時未設定"}
                    </span>
                    {ev.recurrenceLabel ? null : ` ${ev.time}`}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-white/50">
                    {ev.title}
                    {!ev.isPublished ? " · 下書き" : ""}
                    {" · "}
                    定員 {ev.guests}名
                    {" · "}
                    {formatYen(ev.priceYen)}/名
                    {" · "}
                    予約 {confirmed}件
                    {ev.slug ? ` · /events/${ev.slug}` : ""}
                  </p>
                </div>
              </button>

              {open ? (
                <div className="border-t border-white/10 bg-[#0f0f0f] px-4 py-4 md:px-8">
                  {ev.note ? (
                    <p className="mb-4 text-xs text-white/45">{ev.note}</p>
                  ) : null}
                  {ev.bookings.length === 0 ? (
                    <p className="text-sm text-white/40">
                      まだ予約者はいません。公開ページから仮予約されるとここに追加されます。決済確認で本予約になります。
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10 border border-white/10">
                      {ev.bookings.map((r) => {
                        const gOpen = openGuestId === r.id;
                        return (
                          <div key={r.id} className="bg-[#161616]">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenGuestId(gOpen ? null : r.id)
                              }
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/[0.03]"
                            >
                              <span
                                className={`text-white/40 transition ${gOpen ? "rotate-90" : ""}`}
                                aria-hidden
                              >
                                ›
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-white">
                                  {r.bookingNumber ? `${r.bookingNumber} · ` : ""}
                                  {r.name}
                                </p>
                                <p className="mt-0.5 text-xs text-white/45">
                                  {r.guests}名
                                  {r.visited ? " · 来店済" : ""}
                                  {r.status === "cancelled"
                                    ? " · キャンセル"
                                    : ""}
                                  {r.status === "provisional" ? " · 仮予約" : ""}
                                  {r.status === "held" ? " · 仮押さえ" : ""}
                                </p>
                              </div>
                              <span className="shrink-0 text-sm text-white/70">
                                {formatYen(r.total)}
                              </span>
                            </button>
                            {gOpen ? (
                              <div className="border-t border-white/10 px-3 py-3">
                                <GuestChecks
                                  r={r}
                                  patch={patch}
                                  showAromaSwim={false}
                                  onCancel={onCancel}
                                />
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}

function GuestChecks({
  r,
  patch,
  showAromaSwim,
  onCancel,
}: {
  r: BookingListItem;
  patch: (id: string, next: Partial<BookingListItem>) => void;
  showAromaSwim: boolean;
  onCancel: (id: string) => void;
}) {
  const cancellable = r.status !== "cancelled";

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input
            type="checkbox"
            checked={r.visited}
            disabled={!cancellable}
            onChange={(e) => void patch(r.id, { visited: e.target.checked })}
            className="size-4 accent-[#c4a574]"
          />
          来店あり
        </label>
        {showAromaSwim ? (
          <>
            <label className="flex items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={r.aromaChecked}
                disabled={!cancellable}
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
                disabled={!cancellable}
                onChange={(e) =>
                  void patch(r.id, { swimChecked: e.target.checked })
                }
                className="size-4 accent-[#c4a574]"
              />
              水着確認OK（
              {r.swim === "rental" ? "レンタル" : "持参"}）
            </label>
          </>
        ) : null}
      </div>
      <div className="mt-4 max-w-xl">
        <Label>メモ</Label>
        <Textarea
          value={r.memo}
          onChange={(e) => void patch(r.id, { memo: e.target.value })}
          rows={3}
          placeholder="受付メモ・特記事項"
          className="mt-2 rounded-none border-white/20 bg-black/40"
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {r.status === "provisional" ? (
          <button
            type="button"
            onClick={async () => {
              if (
                !window.confirm(
                  "決済を確認して、この仮予約を本予約にします。よろしいですか？",
                )
              ) {
                return;
              }
              const res = await fetch("/api/admin/bookings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: r.id, action: "confirmPayment" }),
              });
              const json = (await res.json()) as { error?: string };
              if (!res.ok) {
                window.alert(json.error || "確定に失敗しました。");
                return;
              }
              patch(r.id, { status: "confirmed" });
            }}
            className="border border-[#c4a574]/50 bg-[#c4a574] px-4 py-2 text-xs text-[#161410] hover:bg-[#d4b884]"
          >
            決済を確認して本予約にする
          </button>
        ) : null}
        {cancellable && r.endAt ? (
          <a
            href={googleCalendarAddUrl(
              bookingCalendarEvent({
                bookingId: r.id,
                bookingNumber: r.bookingNumber || null,
                customerName: r.name,
                guests: r.guests,
                totalYen: r.total,
                startAt: r.startAt,
                endAt: r.endAt,
              }),
            )}
            target="_blank"
            rel="noreferrer"
            className="border border-white/25 px-4 py-2 text-xs text-white/80 hover:bg-white/10"
          >
            Googleカレンダーに追加
          </a>
        ) : null}
        {cancellable ? (
          <button
            type="button"
            onClick={() => onCancel(r.id)}
            className="border border-red-400/40 px-4 py-2 text-xs text-red-300/90 hover:bg-red-400/10"
          >
            この予約をキャンセル
          </button>
        ) : (
          <p className="text-xs text-white/40">キャンセル済みです。</p>
        )}
      </div>
    </>
  );
}
