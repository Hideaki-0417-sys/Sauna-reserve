"use client";

import { useCallback, useEffect, useState } from "react";
import { SystemAdminGate } from "@/components/admin/role-gate";

type SystemLog = {
  id: string;
  actor_id: string | null;
  level: string;
  category: string;
  message: string;
  meta: Record<string, unknown> | null;
  created_at: string;
};

function formatAt(iso: string) {
  try {
    return new Date(iso).toLocaleString("ja-JP", { hour12: false });
  } catch {
    return iso;
  }
}

function LogsBody() {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/logs");
      const json = (await res.json()) as { logs?: SystemLog[]; error?: string };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setLogs([]);
        return;
      }
      setLogs(json.logs || []);
    } catch {
      setError("読み込みに失敗しました。");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-white">システムログ</h1>
          <p className="mt-2 text-sm text-white/45">system_admin 専用</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="border border-white/20 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
        >
          再読み込み
        </button>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      {!loading && logs.length === 0 && !error ? (
        <p className="mt-8 text-sm text-white/40">ログはまだありません。</p>
      ) : null}

      <ul className="mt-8 divide-y divide-white/10 border border-white/10">
        {logs.map((log) => (
          <li key={log.id} className="px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs text-white/40">{formatAt(log.created_at)}</p>
              <p className="text-[11px] tracking-wider text-[#c4a574]">
                {log.category}
                {log.level && log.level !== "info" ? ` · ${log.level}` : ""}
              </p>
            </div>
            <p className="mt-1 text-sm text-white/80">{log.message}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminLogsPage() {
  return (
    <SystemAdminGate>
      <LogsBody />
    </SystemAdminGate>
  );
}
