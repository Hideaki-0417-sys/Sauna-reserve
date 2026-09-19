"use client";

import {
  FacilityOwnerGate,
} from "@/components/admin/role-gate";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ja } from "date-fns/locale";
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatYen } from "@/lib/booking/pricing";
import { DEMO_BOOKINGS } from "@/lib/admin/demo-bookings";

function summarize(
  from: Date,
  to: Date,
): { count: number; revenue: number; occupancy: number } {
  const rows = DEMO_BOOKINGS.filter((b) => {
    const d = parseISO(b.date);
    return isWithinInterval(d, { start: from, end: to });
  });
  const revenue = rows.reduce((s, r) => s + r.total, 0);
  const days =
    Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000) + 1);
  // 1日あたり枠数の仮値（7:30–24:30 / 2.5h）≈ 6枠
  const capacity = days * 6;
  return {
    count: rows.length,
    revenue,
    occupancy: Math.min(1, rows.length / capacity),
  };
}

function PeriodCard({
  title,
  rangeLabel,
  stats,
}: {
  title: string;
  rangeLabel: string;
  stats: { count: number; revenue: number; occupancy: number };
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

  const day = useMemo(() => startOfDay(parseISO(anchor)), [anchor]);
  const weekStart = startOfWeek(day, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(day, { weekStartsOn: 1 });
  const monthStart = startOfMonth(day);
  const monthEnd = endOfMonth(day);

  const dayStats = useMemo(() => summarize(day, day), [day]);
  const weekStats = useMemo(
    () => summarize(weekStart, weekEnd),
    [weekStart, weekEnd],
  );
  const monthStats = useMemo(
    () => summarize(monthStart, monthEnd),
    [monthStart, monthEnd],
  );

  const dayBookings = DEMO_BOOKINGS.filter((b) =>
    isSameDay(parseISO(b.date), day),
  );

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">ダッシュボード</h1>
      <p className="mt-2 text-sm text-white/45">
        基準日を選ぶと、その日・週・月の3パターンを同時に表示します（デモ数値）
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
              setAnchor(format(addDays(parseISO(anchor), -1), "yyyy-MM-dd"))
            }
            className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
          >
            前日
          </button>
          <button
            type="button"
            onClick={() =>
              setAnchor(format(addDays(parseISO(anchor), 1), "yyyy-MM-dd"))
            }
            className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
          >
            翌日
          </button>
        </div>
      </div>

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
