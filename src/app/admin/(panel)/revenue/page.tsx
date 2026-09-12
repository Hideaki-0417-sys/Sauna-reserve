import { formatYen, calcRevenueShare } from "@/lib/booking/pricing";

const GROSS = 756000;

export default function AdminRevenuePage() {
  const share = calcRevenueShare(GROSS);

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">レベニューシェア</h1>
      <p className="mt-2 text-sm text-white/45">
        system_admin 専用。決済済み売上 × 5%
      </p>
      <div className="mt-10 grid max-w-lg gap-4">
        <div className="border border-white/10 p-6">
          <p className="text-xs text-white/40">今月の決済済み売上（デモ）</p>
          <p className="mt-2 font-serif text-4xl">{formatYen(GROSS)}</p>
        </div>
        <div className="border border-[#c4a574]/40 bg-[#c4a574]/5 p-6">
          <p className="text-xs text-[#c4a574]/80">手数料 5%</p>
          <p className="mt-2 font-serif text-4xl text-[#c4a574]">
            {formatYen(share)}
          </p>
        </div>
      </div>
    </div>
  );
}
