"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginDemo } from "@/lib/auth/demo-auth";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/booking";

  const [email, setEmail] = useState("demo@macachette.test");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = loginDemo(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(next);
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4">
      <div>
        <Label htmlFor="email">メールアドレス</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-2 rounded-none border-white/20 bg-black/40"
        />
      </div>
      <div>
        <Label htmlFor="password">パスワード</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 rounded-none border-white/20 bg-black/40"
        />
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <Button
        type="submit"
        className="w-full rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
      >
        ログインして予約へ
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-4 py-24 sm:px-6">
        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]/80">
          会員ログイン
        </p>
        <h1 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
          ログイン
        </h1>
        <p className="mt-3 text-sm text-white/50">
          ご予約の前に、アカウントへログインしてください。
        </p>

        <Suspense fallback={<p className="mt-8 text-sm text-white/40">読み込み中…</p>}>
          <LoginForm />
        </Suspense>

        <div className="mt-8 border border-white/10 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
          <p className="text-white/60">テスト用アカウント</p>
          <p className="mt-2">demo@macachette.test / demo1234</p>
          <p>hanako@example.com / hanako123</p>
        </div>

        <p className="mt-6 text-sm text-white/50">
          はじめての方は{" "}
          <Link href="/signup" className="text-[#c4a574] hover:underline">
            アカウント作成
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
