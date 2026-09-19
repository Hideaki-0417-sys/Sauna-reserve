"use client";

import { useMemo, useState } from "react";
import { useAdminSession } from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ROLE_LABELS } from "@/lib/roles";

type Inquiry = {
  id: string;
  receivedAt: string;
  name: string;
  email: string;
  body: string;
  replies: {
    id: string;
    at: string;
    byName: string;
    byRole: string;
    byEmail: string;
    body: string;
  }[];
};

const INITIAL: Inquiry[] = [
  {
    id: "iq1",
    receivedAt: "2026-09-18 14:22",
    name: "田中 みお",
    email: "mio@example.com",
    body: "初回利用を検討しています。当日の荷物はどのくらい持っていけばよいですか？",
    replies: [],
  },
  {
    id: "iq2",
    receivedAt: "2026-09-17 09:05",
    name: "小林 翔",
    email: "kobayashi@example.com",
    body: "予約日時の変更は可能でしょうか。",
    replies: [
      {
        id: "r1",
        at: "2026-09-17 10:12",
        byName: "施設オーナー",
        byRole: "施設オーナー",
        byEmail: "owner@macachette.test",
        body: "空き枠があれば変更可能です。ご希望の日時を返信ください。",
      },
    ],
  },
];

export default function AdminInquiriesPage() {
  const session = useAdminSession();
  const [items, setItems] = useState(INITIAL);
  const [openId, setOpenId] = useState<string | null>("iq1");
  const [draft, setDraft] = useState("");

  const open = useMemo(
    () => items.find((i) => i.id === openId) || null,
    [items, openId],
  );

  function sendReply() {
    if (!session || !open || !draft.trim()) return;
    const reply = {
      id: `r-${Date.now()}`,
      at: new Date().toLocaleString("ja-JP", { hour12: false }),
      byName: session.name,
      byRole: ROLE_LABELS[session.role],
      byEmail: session.email,
      body: draft.trim(),
    };
    setItems((prev) =>
      prev.map((i) =>
        i.id === open.id ? { ...i, replies: [...i.replies, reply] } : i,
      ),
    );
    setDraft("");
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">問い合わせ（受信）</h1>
      <p className="mt-2 text-sm text-white/45">
        受信一覧のみ。返信したアカウント（名前・権限・メール）が履歴に残ります。全権限で閲覧できます。
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[18rem_1fr]">
        <ul className="divide-y divide-white/10 border border-white/10">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setOpenId(item.id)}
                className={`w-full px-4 py-3 text-left transition ${
                  openId === item.id ? "bg-white/10" : "hover:bg-white/5"
                }`}
              >
                <p className="text-sm text-white">{item.name}</p>
                <p className="mt-0.5 truncate text-[11px] text-white/40">
                  {item.receivedAt}
                </p>
                <p className="mt-1 truncate text-xs text-white/55">
                  {item.body}
                </p>
              </button>
            </li>
          ))}
        </ul>

        <div className="border border-white/10 bg-[#161616] p-5">
          {!open ? (
            <p className="text-sm text-white/40">左から問い合わせを選んでください。</p>
          ) : (
            <>
              <p className="text-[11px] text-white/40">{open.receivedAt}</p>
              <h2 className="mt-1 font-serif text-2xl text-white">
                {open.name}
              </h2>
              <p className="mt-1 text-xs text-white/45">{open.email}</p>
              <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                {open.body}
              </p>

              <div className="mt-8 space-y-4 border-t border-white/10 pt-6">
                <h3 className="text-xs tracking-wider text-white/40">
                  返信履歴
                </h3>
                {open.replies.length === 0 ? (
                  <p className="text-sm text-white/35">まだ返信はありません。</p>
                ) : (
                  open.replies.map((r) => (
                    <div
                      key={r.id}
                      className="border border-white/10 bg-black/30 p-4"
                    >
                      <p className="text-xs text-white/45">
                        {r.at} ·{" "}
                        <span className="text-[#c4a574]">{r.byName}</span>（
                        {r.byRole} / {r.byEmail}）
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-white/80">
                        {r.body}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-6">
                <Label>返信を書く</Label>
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={4}
                  className="mt-2 rounded-none border-white/20 bg-black/40"
                  placeholder="お客様への返信内容"
                />
                <Button
                  type="button"
                  onClick={sendReply}
                  disabled={!session || !draft.trim()}
                  className="mt-3 rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
                >
                  返信する
                  {session ? `（${session.name}）` : ""}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
