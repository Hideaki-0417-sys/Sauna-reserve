"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_FACILITY } from "@/types/database";

export default function AdminSettingsPage() {
  const [base, setBase] = useState(DEFAULT_FACILITY.base_price_yen);
  const [extra, setExtra] = useState(DEFAULT_FACILITY.extra_guest_price_yen);
  const [open, setOpen] = useState(DEFAULT_FACILITY.open_time.slice(0, 5));
  const [close, setClose] = useState(DEFAULT_FACILITY.close_time.slice(0, 5));
  const [policy, setPolicy] = useState(DEFAULT_FACILITY.cancel_policy_markdown);

  return (
    <div className="max-w-xl">
      <h1 className="font-serif text-3xl text-white">施設設定</h1>
      <p className="mt-2 text-sm text-white/45">
        営業時間・基本料金・キャンセルポリシー（facility_manager / admin）
      </p>
      <form
        className="mt-8 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          alert("デモ保存です。Supabase facility_settings に接続予定。");
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>開店</Label>
            <Input
              value={open}
              onChange={(e) => setOpen(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
          <div>
            <Label>閉店</Label>
            <Input
              value={close}
              onChange={(e) => setClose(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>基本料金（円 / 2時間）</Label>
            <Input
              type="number"
              value={base}
              onChange={(e) => setBase(Number(e.target.value))}
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
          <div>
            <Label>追加人数料金（円）</Label>
            <Input
              type="number"
              value={extra}
              onChange={(e) => setExtra(Number(e.target.value))}
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
        </div>
        <div>
          <Label>キャンセルポリシー（Markdown）</Label>
          <Textarea
            value={policy}
            onChange={(e) => setPolicy(e.target.value)}
            rows={8}
            className="mt-2 rounded-none border-white/20 bg-black/40"
          />
        </div>
        <Button
          type="submit"
          className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
        >
          保存
        </Button>
      </form>
    </div>
  );
}
