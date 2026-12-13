"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { getSession, logout, type SessionUser } from "@/lib/auth/supabase-auth";
import { formatTokyoDeadline } from "@/lib/booking/business-days";
import { formatYen } from "@/lib/booking/pricing";
import { cn } from "@/lib/utils";
import { DEFAULT_FACILITY } from "@/types/database";

type MyBooking = {
  id: string;
  bookingNumber?: string | null;
  day: string;
  slot: string;
  guests: number;
  aroma: string;
  swim: string;
  total: number;
  extra: number;
  status: "confirmed" | "cancelled" | "held" | "provisional";
  holdExpiresAt?: string | null;
  payUrl?: string | null;
};

function statusLabel(s: MyBooking["status"]) {
  if (s === "confirmed") return "本予約";
  if (s === "provisional") return "仮予約";
  if (s === "held") return "仮押さえ中";
  return "キャンセル済み";
}

export default function ReservationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [items, setItems] = useState<MyBooking[]>([]);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/bookings/mine");
    const json = (await res.json()) as { items?: MyBooking[] };
    setItems(json.items || []);
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: number | null = null;

    (async () => {
      const session = await getSession();
      if (!session) {
        router.replace("/login?next=/reservations");
        return;
      }
      if (!alive) return;
      setUser(session);
      await refresh();
      if (!alive) return;
      timer = window.setInterval(() => {
        void refresh();
      }, 30_000);
    })();

    return () => {
      alive = false;
      if (timer !== null) window.clearInterval(timer);
    };
  }, [router, refresh]);

  if (!user) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-2xl px-4 py-28 text-center text-sm text-[#b5aea3]">
          ログイン状態を確認しています…
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="relative mx-auto max-w-2xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push("/");
            router.refresh();
          }}
          className="absolute right-4 top-20 text-[10px] tracking-wide text-white/35 transition hover:text-white/60 sm:right-6 sm:top-24"
        >
          ログアウト
        </button>

        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">MY PAGE</p>
        <h1 className="mt-3 font-serif text-3xl text-[#f7f3ec] sm:text-4xl">
          ご予約内容
        </h1>
        <p className="mt-3 text-sm text-[#b5aea3]">
          {user.name}{" "}
          様の予約一覧です。キャンセルはこちらからお手続きください。
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#8a8175] whitespace-pre-wrap">
          {DEFAULT_FACILITY.cancel_policy_markdown.replace(/[#*]/g, "")}
        </p>

        <div className="mt-8 space-y-4">
          {items.length === 0 ? (
            <div className="border border-white/10 px-5 py-10 text-center text-sm text-[#8a8175]">
              まだ予約がありません。
              <div className="mt-4">
                <Link href="/booking" className="text-[#c4a574] hover:underline">
                  ご予約へ進む
                </Link>
              </div>
            </div>
          ) : (
            items.map((r) => {
              const swim =
                r.swim === "rental"
                  ? "水着レンタル"
                  : r.swim === "bring"
                    ? "水着持参"
                    : r.swim;
              const canCancel =
                r.status === "confirmed" ||
                r.status === "held" ||
                r.status === "provisional";
              const until =
                r.status === "provisional" && r.holdExpiresAt
                  ? formatTokyoDeadline(new Date(r.holdExpiresAt))
                  : "";
              return (
                <article
                  key={r.id}
                  className="border border-white/10 bg-[#1a1714] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] tracking-wider text-[#c4a574]">
                        {statusLabel(r.status)}
                      </p>
                      <p className="mt-2 font-serif text-xl text-[#f0ebe3]">
                        {r.day}
                      </p>
                      <p className="mt-1 text-sm text-[#d2cbc0]">{r.slot}</p>
                    </div>
                    <p className="font-serif text-xl text-[#f7f3ec]">
                      {formatYen(r.total)}
                    </p>
                  </div>
                  <ul className="mt-4 space-y-1 text-xs text-[#8a8175]">
                    {r.bookingNumber ? (
                      <li>予約番号　{r.bookingNumber}</li>
                    ) : null}
                    <li>人数　{r.guests}名</li>
                    <li>追加料金　{formatYen(r.extra)}</li>
                    <li>香り　{r.aroma}</li>
                    <li>水着　{swim}</li>
                  </ul>
                  {r.status === "provisional" ? (
                    <p className="mt-4 text-xs leading-relaxed text-[#d2cbc0]">
                      仮予約です。
                      {until ? `${until}までに` : ""}
                      店舗が決済を確認すると本予約になります。確認できない場合、仮予約は取り消されます。
                    </p>
                  ) : null}
                  {r.status === "provisional" && r.payUrl ? (
                    <a
                      href={r.payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex w-full items-center justify-center bg-[#c4a574] px-4 py-3 text-center text-xs tracking-[0.12em] text-[#161410] hover:bg-[#d4b884]"
                    >
                      クレジットカードで決済する（Airペイ）
                    </a>
                  ) : null}
                  {canCancel ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-5 w-full rounded-none border-white/20 text-xs tracking-widest text-[#d2cbc0]"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            "この予約をキャンセルしますか？ポリシーに沿って返金可否が決まります。",
                          )
                        ) {
                          return;
                        }
                        const res = await fetch("/api/bookings", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "cancel",
                            bookingId: r.id,
                          }),
                        });
                        const json = (await res.json()) as { error?: string };
                        if (!res.ok) {
                          window.alert(json.error || "キャンセルに失敗しました。");
                          return;
                        }
                        await refresh();
                      }}
                    >
                      キャンセルする
                    </Button>
                  ) : null}
                </article>
              );
            })
          )}
        </div>

        <Link
          href="/booking"
          className={cn(
            buttonVariants(),
            "mt-8 flex w-full justify-center rounded-none bg-[#c4a574] py-6 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884]",
          )}
        >
          新しく予約する
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
