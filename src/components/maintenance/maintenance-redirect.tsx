"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

/** ミドルウェア漏れ時の公開ページ側フォールバック */
export function MaintenanceRedirect() {
  const pathname = usePathname();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (
      pathname?.startsWith("/admin") ||
      pathname === "/maintenance"
    ) {
      setChecked(true);
      return;
    }

    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/maintenance", { cache: "no-store" });
        const json = (await res.json()) as { maintenance?: boolean };
        if (alive && json.maintenance) {
          router.replace("/maintenance");
          return;
        }
      } catch {
        /* ignore */
      }
      if (alive) setChecked(true);
    })();

    return () => {
      alive = false;
    };
  }, [pathname, router]);

  if (
    pathname?.startsWith("/admin") ||
    pathname === "/maintenance" ||
    checked
  ) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0c0b09] text-sm text-[#b5aea3]">
      確認中…
    </div>
  );
}
