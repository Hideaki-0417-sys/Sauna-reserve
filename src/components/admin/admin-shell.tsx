import Link from "next/link";
import type { UserRole } from "@/types/database";
import { ROLE_LABELS, navForRole } from "@/lib/roles";

/** Demo role until Supabase Auth is wired. Override via searchParams in pages. */
export const DEMO_ROLE: UserRole = "facility_manager";

export function AdminShell({
  children,
  role = DEMO_ROLE,
}: {
  children: React.ReactNode;
  role?: UserRole;
}) {
  const nav = navForRole(role);

  return (
    <div className="flex min-h-screen bg-[#0f0f0f] text-stone-100">
      <aside className="hidden w-60 shrink-0 border-r border-white/10 bg-[#121212] p-6 md:block">
        <p className="font-serif text-lg tracking-widest">MACACHETTE</p>
        <p className="mt-1 text-[10px] tracking-wider text-white/40">
          CMS · {ROLE_LABELS[role]}
        </p>
        <nav className="mt-10 space-y-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block px-3 py-2 text-sm text-white/60 transition hover:bg-white/5 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/"
          className="mt-10 block text-xs text-[#c4a574] hover:underline"
        >
          LPを表示
        </Link>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/10 px-6 py-4 md:hidden">
          <span className="font-serif tracking-widest">CMS</span>
          <span className="text-xs text-white/40">{ROLE_LABELS[role]}</span>
        </header>
        <div className="flex-1 p-6 md:p-10">{children}</div>
      </div>
    </div>
  );
}
