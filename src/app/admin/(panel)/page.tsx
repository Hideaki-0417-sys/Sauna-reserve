"use client";

import { FacilityOwnerGate } from "@/components/admin/role-gate";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ja } from "date-fns/locale";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatYen } from "@/lib/booking/pricing";

type DashBooking = {
  id: string;
  date: string;
  time: string;
  name: string;
  guests: number;
  total: number;
  status: string;
};

type DashStats = {
  count: number;
  revenue: number;
  occupancy: number;
};

const emptyStats: DashStats = { count: 0, revenue: 0, occupancy: 0 };

async function fetchRange(
  from: string,
  to: string,
): Promise<{ bookings: DashBooking[]; stats: DashStats }> {
  const res = await fetch(
    `/api/admin/dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
  const json = (await res.json()) as {
    bookings?: DashBooking[];
    stats?: DashStats;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || "読み込みに失敗しました。");
  }
  return {
    bookings: json.bookings || [],
    stats: json.stats || emptyStats,
  };
}

function PeriodCard({
  title,
  rangeLabel,
  stats,
}: {
  title: string;
  rangeLabel: string;
  stats: DashStats;
}) {
  return (
    <div className="border border-white/10 bg-[#161616] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-xl text-white">{title}</h2>
        <p className="text-[11px] text-white/40">{rangeLabel}</p>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card className="rounded-none border-white/10 bg-[#121212]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-normal text-white/45">
              予約件数
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-3xl text-white">
            {stats.count}
          </CardContent>
        </Card>
        <Card className="rounded-none border-white/10 bg-[#121212]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-normal text-white/45">
              売上
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-3xl text-white">
            {formatYen(stats.revenue)}
          </CardContent>
        </Card>
        <Card className="rounded-none border-white/10 bg-[#121212]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-normal text-white/45">
              稼働率（概算）
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-3xl text-white">
            {Math.round(stats.occupancy * 100)}%
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <FacilityOwnerGate>
      <DashboardBody />
    </FacilityOwnerGate>
  );
}

function DashboardBody() {
  const [anchor, setAnchor] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [dayStats, setDayStats] = useState(emptyStats);
  const [weekStats, setWeekStats] = useState(emptyStats);
  const [monthStats, setMonthStats] = useState(emptyStats);
  const [dayBookings, setDayBookings] = useState<DashBooking[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const day = useMemo(() => startOfDay(new Date(`${anchor}T00:00:00`)), [anchor]);
  const weekStart = startOfWeek(day, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(day, { weekStartsOn: 1 });
  const monthStart = startOfMonth(day);
  const monthEnd = endOfMonth(day);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const dayKey = format(day, "yyyy-MM-dd");
    const weekFrom = format(weekStart, "yyyy-MM-dd");
    const weekTo = format(weekEnd, "yyyy-MM-dd");
    const monthFrom = format(monthStart, "yyyy-MM-dd");
    const monthTo = format(monthEnd, "yyyy-MM-dd");
    try {
      const [d, w, m] = await Promise.all([
        fetchRange(dayKey, dayKey),
        fetchRange(weekFrom, weekTo),
        fetchRange(monthFrom, monthTo),
      ]);
      setDayStats(d.stats);
      setWeekStats(w.stats);
      setMonthStats(m.stats);
      setDayBookings(d.bookings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "読み込みに失敗しました。");
      setDayStats(emptyStats);
      setWeekStats(emptyStats);
      setMonthStats(emptyStats);
      setDayBookings([]);
    } finally {
      setLoading(false);
    }
  }, [day, weekStart, weekEnd, monthStart, monthEnd]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">ダッシュボード</h1>
      <p className="mt-2 text-sm text-white/45">
        基準日を選ぶと、その日・週・月の3パターンを同時に表示します。
      </p>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div>
          <Label htmlFor="anchor">基準日</Label>
          <Input
            id="anchor"
            type="date"
            value={anchor}
            onChange={(e) => setAnchor(e.target.value)}
            className="mt-2 w-auto rounded-none border-white/20 bg-black/40"
          />
        </div>
        <div className="flex gap-2 pb-0.5">
          <button
            type="button"
            onClick={() => setAnchor(format(new Date(), "yyyy-MM-dd"))}
            className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
          >
            今日
          </button>
          <button
            type="button"
            onClick={() =>
              setAnchor(format(addDays(day, -1), "yyyy-MM-dd"))
            }
            className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
          >
            前日
          </button>
          <button
            type="button"
            onClick={() =>
              setAnchor(format(addDays(day, 1), "yyyy-MM-dd"))
            }
            className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
          >
            翌日
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      <div className="mt-8 space-y-5">
        <PeriodCard
          title="日"
          rangeLabel={format(day, "yyyy年M月d日（E）", { locale: ja })}
          stats={dayStats}
        />
        <PeriodCard
          title="週間"
          rangeLabel={`${format(weekStart, "M/d")} – ${format(weekEnd, "M/d")}`}
          stats={weekStats}
        />
        <PeriodCard
          title="月"
          rangeLabel={format(monthStart, "yyyy年M月", { locale: ja })}
          stats={monthStats}
        />
      </div>

      <div className="mt-10">
        <h2 className="font-serif text-xl text-white">基準日の予約</h2>
        {dayBookings.length === 0 ? (
          <p className="mt-3 text-sm text-white/40">この日の予約はありません。</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border border-white/10">
            {dayBookings.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="text-white/80">
                  {b.time} · {b.name} · {b.guests}名
                </span>
                <span className="text-white/50">{formatYen(b.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
