"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getSession, subscribeAuth, type SessionUser } from "@/lib/auth/supabase-auth";

const NAV = [
  { href: "/#concept", label: "コンセプト" },
  { href: "/#spaces", label: "空間" },
  { href: "/#menu", label: "メニュー" },
  { href: "/#access", label: "アクセス" },
  { href: "/#faq", label: "FAQ" },
  { href: "/events", label: "お知らせ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let alive = true;
    const sync = async () => {
      const s = await getSession();
      if (alive) setUser(s);
    };
    sync();
    const unsub = subscribeAuth(() => {
      void sync();
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#161410]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="font-serif text-base tracking-[0.18em] text-[#f0ebe3] sm:text-lg sm:tracking-[0.2em]"
        >
          MACACHETTE
        </Link>

        <nav className="hidden items-center gap-8 text-sm text-[#b5aea3] md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="transition hover:text-[#f0ebe3]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/booking"
            className={cn(
              buttonVariants(),
              "rounded-none bg-[#c4a574] px-3 py-2 text-[10px] tracking-widest text-[#161410] hover:bg-[#d4b884] sm:px-5 sm:text-xs",
            )}
          >
            ご予約
          </Link>
          {user ? (
            <Link
              href="/reservations"
              className="px-1.5 py-2 text-[10px] tracking-wide text-white/35 transition hover:text-white/60 sm:px-2"
            >
              予約確認
            </Link>
          ) : (
            <Link
              href="/login"
              className="px-1.5 py-2 text-[10px] tracking-wide text-white/35 transition hover:text-white/60 sm:px-2"
            >
              ログイン
            </Link>
          )}
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center text-[#f0ebe3] md:hidden"
            aria-label={open ? "メニューを閉じる" : "メニューを開く"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-white/10 bg-[#1a1714] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-2 py-3 text-sm text-[#d2cbc0]"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#12100e] px-4 py-10 text-center text-[#8a8175] sm:py-12">
      <p className="font-serif text-sm tracking-[0.25em] text-[#d2cbc0]">
        MACACHETTE SAUNA
      </p>
      <p className="mt-3 text-xs">完全個室プライベートサウナ · 完全予約制</p>
      <p className="mt-4 text-xs">
        <Link
          href="/contact"
          className="text-[#c4a574] underline-offset-4 hover:underline"
        >
          お問い合わせ
        </Link>
      </p>
      <p className="mt-8 text-[10px] tracking-wide">
        © {new Date().getFullYear()} Macachette. All rights reserved.
      </p>
    </footer>
  );
}
