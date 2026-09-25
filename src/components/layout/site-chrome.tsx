"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getSession,
  subscribeAuth,
  type SessionUser,
} from "@/lib/auth/supabase-auth";

const NAV = [
  { href: "/#concept", label: "コンセプト" },
  { href: "/#spaces", label: "空間" },
  { href: "/#access", label: "アクセス" },
  { href: "/#faq", label: "FAQ" },
  { href: "/events", label: "お知らせ" },
  { href: "/menu", label: "メニュー" },
];

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function useInstagramUrl() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/facility");
        const json = (await res.json()) as {
          facility?: { instagram_url?: string | null };
        };
        if (!alive) return;
        const next = json.facility?.instagram_url?.trim() || null;
        setUrl(next);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return url;
}

function InstagramLink({
  url,
  className,
}: {
  url: string;
  className?: string;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Instagram"
      className={cn(
        "inline-flex items-center justify-center text-[#b5aea3] transition hover:text-[#f0ebe3]",
        className,
      )}
    >
      <InstagramIcon className="size-4" />
    </a>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const instagramUrl = useInstagramUrl();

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
          {instagramUrl ? (
            <InstagramLink
              url={instagramUrl}
              className="hidden size-9 sm:inline-flex"
            />
          ) : null}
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
            {instagramUrl ? (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-2 py-3 text-sm text-[#d2cbc0]"
                onClick={() => setOpen(false)}
              >
                <InstagramIcon className="size-4" />
                Instagram
              </a>
            ) : null}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  const instagramUrl = useInstagramUrl();

  return (
    <footer className="border-t border-white/10 bg-[#12100e] px-4 py-10 text-center text-[#8a8175] sm:py-12">
      <p className="font-serif text-sm tracking-[0.25em] text-[#d2cbc0]">
        MACACHETTE SAUNA
      </p>
      <p className="mt-3 text-xs">完全個室プライベートサウナ · 完全予約制</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs">
        <Link
          href="/contact"
          className="text-[#c4a574] underline-offset-4 hover:underline"
        >
          お問い合わせ
        </Link>
        {instagramUrl ? (
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[#c4a574] underline-offset-4 hover:underline"
          >
            <InstagramIcon className="size-3.5" />
            Instagram
          </a>
        ) : null}
      </div>
      <p className="mt-8 text-[10px] tracking-wide">
        © {new Date().getFullYear()} Macachette. All rights reserved.
      </p>
    </footer>
  );
}
