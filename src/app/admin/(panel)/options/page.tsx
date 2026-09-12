const PAGES = [
  ["options", "体験オプション", "アロマ3種・水着レンタル等の追加・編集"],
  ["menu", "フード・ドリンク", "メニューの追加・編集"],
  ["posts", "イベント・お知らせ", "CMS投稿・公開"],
  ["media", "LP画像", "Hero / ギャラリーを Supabase Storage へ"],
  ["inquiries", "問い合わせ", "現場からの送信 / admin受信"],
  ["revenue", "レベニューシェア", "売上×5%（system_adminのみ）"],
  ["logs", "システムログ", "操作・エラーログ（system_adminのみ）"],
] as const;

function Placeholder({
  title,
  desc,
}: {
  title: string;
  desc: string;
}) {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">{title}</h1>
      <p className="mt-2 text-sm text-white/45">{desc}</p>
      <div className="mt-8 border border-dashed border-white/15 p-8 text-sm text-white/40">
        UI骨格を配置済み。Supabase CRUD・RLS・Storage 連携を次フェーズで実装します。
      </div>
    </div>
  );
}

export default function AdminOptionsPage() {
  return <Placeholder title={PAGES[0][1]} desc={PAGES[0][2]} />;
}
