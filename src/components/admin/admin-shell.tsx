"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  getStaffSession,
  logout,
  type StaffSession,
} from "@/lib/auth/supabase-auth";
import { ROLE_LABELS, navForRole } from "@/lib/roles";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<StaffSession | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const s = await getStaffSession();
      if (!alive) return;
      if (!s) {
        router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setSession(s);
    })();
    return () => {
      alive = false;
    };
  }, [pathname, router]);

  if (session === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] text-sm text-white/40">
        読み込み中…
      </div>
    );
  }

  if (!session) return null;

  const nav = navForRole(session.role);

  async function handleLogout() {
    await logout();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-[#0f0f0f] text-stone-100">
      <aside className="hidden w-60 shrink-0 border-r border-white/10 bg-[#121212] p-6 md:block">
        <p className="font-serif text-lg tracking-widest">MACACHETTE</p>
        <p className="mt-1 text-[10px] tracking-wider text-white/40">
          CMS · {ROLE_LABELS[session.role]}
        </p>
        <p className="mt-1 truncate text-[11px] text-white/30">{session.name}</p>
        <nav className="mt-10 space-y-1">
          {nav.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-3 py-2 text-sm transition ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => {
            void handleLogout();
          }}
          className="mt-8 block text-xs text-white/40 hover:text-white"
        >
          ログアウト
        </button>
        <Link
          href="/"
          className="mt-4 block text-xs text-[#c4a574] hover:underline"
        >
          LPを表示
        </Link>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/10 px-6 py-4 md:hidden">
          <span className="font-serif tracking-widest">CMS</span>
          <span className="text-xs text-white/40">
            {ROLE_LABELS[session.role]}
          </span>
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-2 md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-none border border-white/15 px-3 py-1.5 text-[11px] text-white/70"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1 p-6 md:p-10">{children}</div>
      </div>
    </div>
  );
}
