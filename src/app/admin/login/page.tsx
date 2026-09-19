"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import {
  ADMIN_DEMO_USERS,
  loginAdminDemo,
} from "@/lib/auth/admin-demo-auth";
import { ROLE_LABELS } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("owner@macachette.test");
  const [password, setPassword] = useState("owner1234");
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = loginAdminDemo(email, password);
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
  }

  function fill(emailValue: string, passwordValue: string) {
    setEmail(emailValue);
    setPassword(passwordValue);
    setError("");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] px-6 py-12">
      <div className="w-full max-w-md border border-white/10 bg-[#121212] p-8">
        <p className="font-serif text-2xl tracking-widest text-white">
          MACACHETTE
        </p>
        <p className="mt-2 text-xs text-white/45">管理者ログイン（デモ）</p>

        <form className="mt-8 space-y-4" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="email">メール</Label>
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
            <Label htmlFor="password">パスワード</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 rounded-none border-white/20 bg-black/40"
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
            className="w-full rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
          >
            ログイン
          </Button>
        </form>

        <div className="mt-8 space-y-2 border-t border-white/10 pt-6">
          <p className="text-[11px] tracking-wider text-white/40">
            権限別デモアカウント（クリックで入力）
          </p>
          {ADMIN_DEMO_USERS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => fill(u.email, u.password)}
              className="flex w-full items-center justify-between border border-white/10 px-3 py-2 text-left text-xs text-white/70 transition hover:border-[#c4a574]/50 hover:bg-white/5"
            >
              <span>
                <span className="text-white/90">{ROLE_LABELS[u.role]}</span>
                <span className="mt-0.5 block text-white/35">{u.email}</span>
              </span>
              <span className="text-white/30">{u.password}</span>
            </button>
          ))}
        </div>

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
