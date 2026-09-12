import { formatYen, calcRevenueShare } from "@/lib/booking/pricing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DEMO = {
  bookingsMonth: 42,
  revenueMonth: 756000,
  occupancy: 0.68,
};

export default function AdminDashboardPage() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">ダッシュボード</h1>
      <p className="mt-2 text-sm text-white/45">
        売上・予約・稼働率（デモ数値。Supabase接続後に実データ化）
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card className="rounded-none border-white/10 bg-[#161616]">
          <CardHeader>
            <CardTitle className="text-sm font-normal text-white/50">
              今月の予約件数
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-4xl text-white">
            {DEMO.bookingsMonth}
          </CardContent>
        </Card>
        <Card className="rounded-none border-white/10 bg-[#161616]">
          <CardHeader>
            <CardTitle className="text-sm font-normal text-white/50">
              今月の売上
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-4xl text-white">
            {formatYen(DEMO.revenueMonth)}
          </CardContent>
        </Card>
        <Card className="rounded-none border-white/10 bg-[#161616]">
          <CardHeader>
            <CardTitle className="text-sm font-normal text-white/50">
              稼働率（概算）
            </CardTitle>
          </CardHeader>
          <CardContent className="font-serif text-4xl text-white">
            {Math.round(DEMO.occupancy * 100)}%
          </CardContent>
        </Card>
      </div>
      <p className="mt-6 text-xs text-white/35">
        システム管理者向け手数料（参考）:{" "}
        {formatYen(calcRevenueShare(DEMO.revenueMonth))}（売上×5%）
      </p>
    </div>
  );
}
