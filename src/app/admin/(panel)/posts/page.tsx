"use client";

import { FacilityOwnerGate } from "@/components/admin/role-gate";

function PostsBody() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">イベント・お知らせ</h1>
      <p className="mt-2 text-sm text-white/45">
        施設オーナー以上が投稿・編集・公開できます（CRUDは次フェーズ）。
      </p>
      <div className="mt-8 border border-dashed border-white/15 p-8 text-sm text-white/40">
        UI骨格。`posts` テーブルと接続予定。公開側は `/events` に反映予定。
      </div>
    </div>
  );
}

export default function AdminPostsPage() {
  return (
    <FacilityOwnerGate>
      <PostsBody />
    </FacilityOwnerGate>
  );
}
