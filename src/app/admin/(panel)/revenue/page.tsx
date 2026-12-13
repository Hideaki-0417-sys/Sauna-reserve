export default function AdminRevenuePage() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">レベニューシェア</h1>
      <p className="mt-2 text-sm text-white/45">
        system_admin 専用。決済済み売上 × 5%
      </p>
      <div className="mt-10 max-w-lg border border-white/10 p-6">
        <p className="text-sm text-white/70">準備中</p>
        <p className="mt-2 text-xs leading-relaxed text-white/40">
          実データ連携はフェーズ3で実装予定です。現在の売上はダッシュボードと予約一覧でご確認ください。
        </p>
      </div>
    </div>
  );
}
