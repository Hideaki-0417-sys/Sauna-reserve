export default function AdminMediaPage() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">LP画像</h1>
      <p className="mt-2 text-sm text-white/45">
        Hero・施設写真を Supabase Storage 経由で差し替え
      </p>
      <div className="mt-8 border border-dashed border-white/15 p-8 text-sm text-white/40">
        アップロードUI骨格。`media_assets` + Storage バケット連携予定。
      </div>
    </div>
  );
}
