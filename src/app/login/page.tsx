"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/lib/auth/supabase-auth";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/booking";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await login(email, password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(next);
    router.refresh();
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
          required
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
          required
        />
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <Button
        type="submit"
        disabled={loading}
        className="w-full rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
      >
        {loading ? "ログイン中…" : "ログインして予約へ"}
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

        <Suspense
          fallback={<p className="mt-8 text-sm text-white/40">読み込み中…</p>}
        >
          <LoginForm />
        </Suspense>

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
