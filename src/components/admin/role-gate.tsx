"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getStaffSession,
  type StaffSession,
} from "@/lib/auth/supabase-auth";
import { canManageFacility, canViewSystemLogs, ROLE_LABELS } from "@/lib/roles";
import type { UserRole } from "@/types/database";

/** 施設オーナー以上のみ閲覧・操作できる画面用 */
export function useAdminSession(): StaffSession | null | undefined {
  const [session, setSession] = useState<StaffSession | null | undefined>(
    undefined,
  );
  useEffect(() => {
    let alive = true;
    (async () => {
      const s = await getStaffSession();
      if (alive) setSession(s);
    })();
    return () => {
      alive = false;
    };
  }, []);
  return session;
}

export function FacilityOwnerGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = useAdminSession();

  if (session === undefined) {
    return <p className="text-sm text-white/40">読み込み中…</p>;
  }
  if (!session || !canManageFacility(session.role)) {
    return (
      <div className="max-w-lg border border-white/10 bg-[#161616] p-8">
        <h1 className="font-serif text-2xl text-white">権限がありません</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/50">
          この画面は施設オーナー以上（
          {ROLE_LABELS.facility_manager} / {ROLE_LABELS.system_admin}
          ）のみ閲覧・操作できます。
        </p>
        <Link
          href="/admin/bookings"
          className="mt-6 inline-block text-sm text-[#c4a574] hover:underline"
        >
          予約一覧へ戻る
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function SystemAdminGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = useAdminSession();

  if (session === undefined) {
    return <p className="text-sm text-white/40">読み込み中…</p>;
  }
  if (!session || !canViewSystemLogs(session.role)) {
    return (
      <div className="max-w-lg border border-white/10 bg-[#161616] p-8">
        <h1 className="font-serif text-2xl text-white">権限がありません</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/50">
          この画面は {ROLE_LABELS.system_admin} のみ閲覧できます。
        </p>
        <Link
          href="/admin"
          className="mt-6 inline-block text-sm text-[#c4a574] hover:underline"
        >
          ダッシュボードへ戻る
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function canEditFacility(role: UserRole) {
  return canManageFacility(role);
}
