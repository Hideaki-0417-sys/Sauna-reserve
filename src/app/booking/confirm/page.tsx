"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth/supabase-auth";
import {
  DEMO_CARD,
  formatCardExpiry,
  formatCardNumber,
  formatCvv,
  validateCardInput,
} from "@/lib/booking/card-format";
import { HOLD_MINUTES } from "@/lib/booking/demo-reservations";
import { formatYen } from "@/lib/booking/pricing";
import { cn } from "@/lib/utils";
import { DEFAULT_FACILITY } from "@/types/database";

const AROMA_IMAGES: Record<string, string> = {
  citrus: "/images/aroma-citrus-v2.png",
  woody: "/images/aroma-woody-v2.png",
  floral: "/images/aroma-floral-v2.png",
  シトラス: "/images/aroma-citrus-v2.png",
  ウッディ: "/images/aroma-woody-v2.png",
  フローラル: "/images/aroma-floral-v2.png",
};

function ConfirmInner() {
  const router = useRouter();
  const sp = useSearchParams();

  const day = sp.get("day") || "";
  const slot = sp.get("slot") || "";
  const startIso = sp.get("start") || "";
  const guests = Number(sp.get("guests") || 2);
  const aroma = sp.get("aroma") || "";
  const aromaId = sp.get("aromaId") || "";
  const swim = sp.get("swim") || "";
  const swimLabelParam = sp.get("swimLabel") || "";
  const total = Number(sp.get("total") || 0);
  const extra = Number(sp.get("extra") || 0);
  const base = Number(sp.get("base") || DEFAULT_FACILITY.base_price_yen);
  const options = Number(sp.get("options") || 0);
  const unitPrice = Number(sp.get("unitPrice") || 0);
  const eventSlug = sp.get("event") || "";
  const eventTitle = sp.get("eventTitle") || "";
  const postId = sp.get("postId") || "";
  const isEvent = Boolean(eventSlug);

  const [cardNumber, setCardNumber] = useState<string>(DEMO_CARD.numberDisplay);
  const [cardExp, setCardExp] = useState<string>(DEMO_CARD.exp);
  const [cardCvv, setCardCvv] = useState<string>(DEMO_CARD.cvv);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [holdNote, setHoldNote] = useState("");
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [remainSec, setRemainSec] = useState<number | null>(null);

  const swimLabel =
    swimLabelParam ||
    (swim === "rental"
      ? "水着レンタル"
      : swim === "bring"
        ? "水着持参"
        : swim || "—");
  const aromaImage =
    AROMA_IMAGES[aromaId] ||
    AROMA_IMAGES[aroma] ||
    "/images/aroma-citrus-v2.png";

  const backHref = isEvent ? `/events/${encodeURIComponent(eventSlug)}` : "/booking";

  const cardCheck = validateCardInput({
    number: cardNumber,
    exp: cardExp,
    cvv: cardCvv,
  });
  const canPay = cardCheck.ok;

  useEffect(() => {
    if (!day || !slot || !startIso) return;
    let alive = true;
    (async () => {
      const session = await getSession();
      if (!session) {
        router.replace(
          `/login?next=${encodeURIComponent(`/booking/confirm?${sp.toString()}`)}`,
        );
        return;
      }
      if (!alive) return;
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "hold",
          startIso,
          guests,
          aroma: aroma || "イベント",
          swim: swim || "bring",
          total,
          extra,
          postId: postId || undefined,
          eventSlug: eventSlug || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        holdExpiresAt?: string;
      };
      if (!alive) return;
      if (!res.ok || !json.ok) {
        setError(json.error || "仮押さえに失敗しました。");
        setHoldNote("");
        setHoldExpiresAt(null);
        return;
      }
      setError("");
      setHoldExpiresAt(json.holdExpiresAt ?? null);
      setHoldNote(
        `この枠を${HOLD_MINUTES}分間仮押さえしています。お支払いが完了しない場合、自動で解除されます。`,
      );
    })();
    return () => {
      alive = false;
    };
  }, [day, slot, startIso, guests, aroma, swim, total, extra, postId, eventSlug, router, sp]);

  useEffect(() => {
    if (!holdExpiresAt) {
      setRemainSec(null);
      return;
    }
    const tick = () => {
      const left = Math.max(
        0,
        Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000),
      );
      setRemainSec(left);
      if (left <= 0) {
        setError(
          isEvent
            ? "仮押さえの期限が切れました。お知らせページからもう一度お進みください。"
            : "仮押さえの期限が切れました。予約画面に戻り、もう一度お選びください。",
        );
        setHoldNote("");
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [holdExpiresAt, isEvent]);

  const remainLabel =
    remainSec === null
      ? null
      : `${String(Math.floor(remainSec / 60)).padStart(2, "0")}:${String(remainSec % 60).padStart(2, "0")}`;

  async function handlePay() {
    setError("");
    const check = validateCardInput({
      number: cardNumber,
      exp: cardExp,
      cvv: cardCvv,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    const session = await getSession();
    if (!session) {
      setError("ログインが必要です。");
      return;
    }
    setPaying(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          startIso,
          guests,
          aroma: aroma || "イベント",
          swim: swim || "bring",
          total,
          extra,
          postId: postId || undefined,
          eventSlug: eventSlug || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "予約確定に失敗しました。");
        setPaying(false);
        return;
      }
      const q = new URLSearchParams({
        day,
        slot,
        guests: String(guests),
        aroma: aroma || "イベント",
        swim: swim || "bring",
        total: String(total),
        extra: String(extra),
      });
      if (eventSlug) q.set("event", eventSlug);
      router.push(`/booking/complete?${q.toString()}`);
    } catch {
      setError("決済に失敗しました。もう一度お試しください。");
      setPaying(false);
    }
  }

  if (!day || !slot) {
    return (
      <div className="py-20 text-center text-sm text-[#b5aea3]">
        予約内容が見つかりません。
        <div className="mt-4">
          <Link href={backHref} className="text-[#c4a574] hover:underline">
            {isEvent ? "お知らせへ戻る" : "予約画面へ戻る"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">確認・お支払い</p>
      <h1 className="mt-3 font-serif text-3xl text-[#f7f3ec] sm:text-4xl">
        {isEvent ? "イベント予約のお支払い" : "予約内容の確認"}
      </h1>
      <p className="mt-3 text-sm text-[#b5aea3]">
        {isEvent
          ? "イベント日時は固定です。内容をご確認のうえ、クレジットカードでお支払いください。"
          : "内容をご確認のうえ、クレジットカードでお支払いください。"}
      </p>
      {holdNote ? (
        <p className="mt-3 border border-[#c4a574]/30 bg-[#c4a574]/10 px-3 py-2 text-xs leading-relaxed text-[#c4a574]">
          {holdNote}
          {remainLabel ? (
            <span className="mt-1 block font-mono tracking-wider">
              残り {remainLabel}
            </span>
          ) : null}
        </p>
      ) : null}

      <div className="mt-8 space-y-4 border border-white/10 bg-[#1a1714] p-5 sm:p-6">
        {isEvent && eventTitle ? (
          <Row label="イベント" value={eventTitle} />
        ) : null}
        <Row label="日時" value={`${day} ${slot}`} />
        <Row label="人数" value={`${guests}名`} />
        {!isEvent ? (
          <Row
            label="追加料金"
            value={formatYen(extra)}
            hint={
              guests <= DEFAULT_FACILITY.base_guests
                ? "2名様までは追加料金なし"
                : `3名様以降 × ${guests - DEFAULT_FACILITY.base_guests}名`
            }
          />
        ) : null}
        {!isEvent ? <Row label="香り" value={aroma} /> : null}
        {!isEvent ? <Row label="水着" value={swimLabel} /> : null}
      </div>

      {!isEvent ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <figure className="border border-white/10 bg-[#12100e] p-3">
            <div className="relative mx-auto aspect-square max-h-44 w-full max-w-[11rem]">
              <Image
                src={aromaImage}
                alt={`${aroma}の香り`}
                fill
                className="object-contain"
                sizes="176px"
              />
            </div>
            <figcaption className="mt-2 text-center text-xs text-[#8a8175]">
              香り：{aroma}
            </figcaption>
          </figure>
          <figure className="border border-white/10 bg-[#12100e] p-3">
            <div className="relative mx-auto aspect-[3/4] max-h-44 w-full max-w-[11rem]">
              <Image
                src="/images/swimsuit-wear.png"
                alt="水着着用のイメージ"
                fill
                className="object-contain"
                sizes="176px"
              />
            </div>
            <figcaption className="mt-2 text-center text-xs text-[#8a8175]">
              水着：{swimLabel}
            </figcaption>
          </figure>
        </div>
      ) : null}

      <div className="mt-6 border border-white/15 p-5">
        <p className="text-[10px] tracking-[0.2em] text-[#8a8175]">合計</p>
        <p className="mt-2 font-serif text-4xl text-[#f7f3ec]">
          {formatYen(total)}
        </p>
        <ul className="mt-3 space-y-1 text-xs text-[#8a8175]">
          {isEvent ? (
            <>
              <li>
                1名あたり{" "}
                {formatYen(unitPrice || Math.round(total / Math.max(1, guests)))}
              </li>
              <li>
                {guests}名 × 単価 = {formatYen(total)}
              </li>
            </>
          ) : (
            <>
              <li>基本料金 {formatYen(base)}</li>
              <li>追加料金 {formatYen(extra)}</li>
              {options > 0 ? <li>オプション {formatYen(options)}</li> : null}
            </>
          )}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-[#8a8175] whitespace-pre-wrap">
          {DEFAULT_FACILITY.cancel_policy_markdown.replace(/[#*]/g, "")}
        </p>
      </div>

      <div className="mt-8 border border-white/10 bg-[#1a1714] p-5 sm:p-6">
        <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
          クレジットカード決済
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#8a8175]">
          お支払いはクレジットカードのみです。カード情報は決済事業者へ安全に送信されます。
        </p>

        <div className="mt-5 space-y-3">
          <Field
            label="カード番号"
            value={cardNumber}
            onChange={(v) => setCardNumber(formatCardNumber(v))}
            placeholder="ACCT-000015"
            inputMode="numeric"
            autoComplete="cc-number"
            maxLength={19}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="有効期限（MM/YY）"
              value={cardExp}
              onChange={(v) => setCardExp(formatCardExpiry(v))}
              placeholder="MM/YY"
              inputMode="numeric"
              autoComplete="cc-exp"
              maxLength={5}
            />
            <Field
              label="セキュリティコード"
              value={cardCvv}
              onChange={(v) => setCardCvv(formatCvv(v))}
              placeholder="123"
              inputMode="numeric"
              autoComplete="cc-csc"
              maxLength={4}
            />
          </div>
          <p className="text-[10px] text-[#6f675e]">
            デモ用のテストカードをあらかじめ入力しています（Visa形式・Luhn検証済み）。本番では決済事業者のフォームに差し替えます。
          </p>
          {!cardCheck.ok ? (
            <p className="text-[10px] text-[#c4a574]/80">{cardCheck.error}</p>
          ) : null}
        </div>

        {error ? (
          <p className="mt-4 text-xs text-red-300/90">{error}</p>
        ) : null}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link
          href={backHref}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "flex-1 justify-center rounded-none border-white/20 py-6 text-xs tracking-widest text-[#d2cbc0]",
          )}
        >
          {isEvent ? "お知らせへ戻る" : "内容を修正する"}
        </Link>
        <Button
          type="button"
          disabled={
            paying ||
            !canPay ||
            remainSec === 0 ||
            (!holdNote && Boolean(error))
          }
          className="flex-1 rounded-none bg-[#c4a574] py-6 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884] disabled:opacity-60"
          onClick={handlePay}
        >
          {paying
            ? "決済処理中…"
            : remainSec === 0
              ? "仮押さえ期限切れ"
              : "支払って予約を確定する"}
        </Button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  autoComplete,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: "numeric" | "text";
  autoComplete?: string;
  maxLength?: number;
}) {
  return (
    <label className="block">
      <span className="text-[10px] tracking-wider text-[#8a8175]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        className="mt-1.5 w-full border border-white/15 bg-[#12100e] px-3 py-2.5 font-mono text-sm tracking-wide text-[#f0ebe3] outline-none placeholder:text-[#5c564e] focus:border-[#c4a574]/60"
      />
    </label>
  );
}

function Row({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0">
      <div>
        <p className="text-xs text-[#8a8175]">{label}</p>
        {hint ? <p className="mt-1 text-[10px] text-[#6f675e]">{hint}</p> : null}
      </div>
      <p className="text-sm text-[#f0ebe3]">{value}</p>
    </div>
  );
}

export default function BookingConfirmPage() {
  return (
    <>
      <SiteHeader />
      <main className="px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
        <Suspense
          fallback={
            <p className="text-center text-sm text-[#b5aea3]">読み込み中…</p>
          }
        >
          <ConfirmInner />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
