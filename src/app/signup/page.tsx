"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signup } from "@/lib/auth/supabase-auth";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await signup({ name, email, phone, password });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/booking");
    router.refresh();
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-4 py-24 sm:px-6">
        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]/80">
          新規登録
        </p>
        <h1 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
          アカウント作成
        </h1>
        <p className="mt-3 text-sm text-white/50">
          お名前・メール・電話番号を登録すると、スムーズにご予約いただけます。
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div>
            <Label htmlFor="name">お名前</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              required
            />
          </div>
          <div>
            <Label htmlFor="email">メールアドレス</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              required
            />
          </div>
          <div>
            <Label htmlFor="phone">電話番号</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              required
            />
          </div>
          <div>
            <Label htmlFor="password">パスワード（6文字以上）</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              required
              minLength={6}
            />
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
          >
            {loading ? "登録中…" : "登録して予約へ進む"}
          </Button>
        </form>

        <p className="mt-6 text-sm text-white/50">
          すでにアカウントをお持ちの方は{" "}
          <Link href="/login" className="text-[#c4a574] hover:underline">
            ログイン
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
