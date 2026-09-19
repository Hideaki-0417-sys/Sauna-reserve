"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminSession } from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type InquiryReply = {
  id: string;
  at: string;
  body: string;
};

type Inquiry = {
  id: string;
  receivedAt: string;
  name: string;
  email: string;
  body: string;
  subject?: string;
  status?: string;
  replies: InquiryReply[];
};

function formatReceived(iso: string) {
  try {
    return new Date(iso).toLocaleString("ja-JP", { hour12: false });
  } catch {
    return iso;
  }
}

export default function AdminInquiriesPage() {
  const session = useAdminSession();
  const [items, setItems] = useState<Inquiry[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/inquiries");
      const json = (await res.json()) as {
        inquiries?: Inquiry[];
        error?: string;
        warning?: string;
      };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setItems([]);
        return;
      }
      const list = json.inquiries || [];
      setItems(list);
      setOpenId((prev) => prev || list[0]?.id || null);
      if (json.warning) setError(json.warning);
    } catch {
      setError("読み込みに失敗しました。");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = useMemo(
    () => items.find((i) => i.id === openId) || null,
    [items, openId],
  );

  async function sendReply() {
    if (!session || !open || !draft.trim()) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: open.id,
          replyBody: draft.trim(),
          status: "answered",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "返信に失敗しました。");
        return;
      }
      setDraft("");
      await load();
      setOpenId(open.id);
    } catch {
      setError("返信に失敗しました。");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">問い合わせ（受信）</h1>
      <p className="mt-2 text-sm text-white/45">
        受信一覧のみ履歴に残ります。全権限で閲覧できます。
      </p>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[18rem_1fr]">
        <ul className="divide-y divide-white/10 border border-white/10">
          {items.length === 0 && !loading ? (
            <li className="px-4 py-6 text-sm text-white/40">
              問い合わせはまだありません。
            </li>
          ) : null}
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
                  {formatReceived(item.receivedAt)}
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
            <p className="text-sm text-white/40">
              左から問い合わせを選んでください。
            </p>
          ) : (
            <>
              <p className="text-[11px] text-white/40">
                {formatReceived(open.receivedAt)}
              </p>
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
                        <span className="text-[#c4a574]">スタッフ</span>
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
                  onClick={() => void sendReply()}
                  disabled={!session || !draft.trim() || sending}
                  className="mt-3 rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
                >
                  {sending ? "送信中…" : "返信する"}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
