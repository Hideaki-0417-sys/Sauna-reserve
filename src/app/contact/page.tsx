"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "送信に失敗しました。");
        return;
      }
      setSent(true);
    } catch {
      setError("送信に失敗しました。");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
          お問い合わせ
        </p>
        <h1 className="mt-3 font-serif text-3xl text-[#f7f3ec] sm:text-4xl">
          ご質問・ご相談
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
          ご予約以外のご質問は、こちらからお送りください。内容を確認のうえ、ご連絡いたします。
        </p>
        <div className="mt-6 border border-white/15 bg-[#1e1a16] p-5">
          <p className="text-sm text-[#d2cbc0]">法人・コミュニティ向け月額プランの提案資料はこちら</p>
          <a href="/docs/business-proposal.pdf" target="_blank" rel="noreferrer" className="mt-3 inline-block bg-[#c4a574] px-5 py-2.5 text-sm text-[#161410]">
            提案資料を見る（PDF）
          </a>
        </div>

        {sent ? (
          <div className="mt-10 border border-white/15 bg-[#1e1a16] p-6 text-sm text-[#d2cbc0]">
            送信を受け付けました。内容を確認のうえ、ご連絡いたします。
            <div className="mt-4">
              <Link
                href="/"
                className="text-[#c4a574] underline-offset-4 hover:underline"
              >
                トップへ戻る
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void onSubmit(e)} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="name" className="text-[#d2cbc0]">
                お名前
              </Label>
              <Input
                id="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2 rounded-none border-white/20 bg-[#1e1a16]"
              />
            </div>
            <div>
              <Label htmlFor="email" className="text-[#d2cbc0]">
                メールアドレス
              </Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 rounded-none border-white/20 bg-[#1e1a16]"
              />
            </div>
            <div>
              <Label htmlFor="body" className="text-[#d2cbc0]">
                お問い合わせ内容
              </Label>
              <Textarea
                id="body"
                required
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-2 rounded-none border-white/20 bg-[#1e1a16]"
              />
            </div>
            {error ? (
              <p className="text-sm text-red-300/90" role="alert">
                {error}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={sending}
              className="w-full rounded-none bg-[#c4a574] text-[#161410] hover:bg-[#d4b884]"
            >
              {sending ? "送信中…" : "送信する"}
            </Button>
          </form>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
