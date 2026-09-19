"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { loginStaff } from "@/lib/auth/supabase-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await loginStaff(email, password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace(
      result.user.role === "system_user"
        ? "/admin/bookings"
        : next.startsWith("/admin")
          ? next
          : "/admin",
    );
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] px-6 py-12">
      <div className="w-full max-w-md border border-white/10 bg-[#121212] p-8">
        <p className="font-serif text-2xl tracking-widest text-white">
          MACACHETTE
        </p>
        <p className="mt-2 text-xs text-white/45">管理者ログイン</p>

        <form className="mt-8 space-y-4" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="email">メール</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              autoComplete="username"
              required
            />
          </div>
          <div>
            <Label htmlFor="password">パスワード</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
              autoComplete="current-password"
              required
            />
          </div>
          {error ? (
            <p className="text-sm text-red-300/90" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
          >
            {loading ? "ログイン中…" : "ログイン"}
          </Button>
        </form>

        <p className="mt-6 text-[11px] leading-relaxed text-white/35">
          スタッフアカウントは Supabase Authentication
          で作成し、profiles.role を設定してください。
        </p>

        <Link
          href="/"
          className="mt-6 block text-center text-xs text-[#c4a574] hover:underline"
        >
          LPへ戻る
        </Link>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] text-white/40">
          読み込み中…
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
