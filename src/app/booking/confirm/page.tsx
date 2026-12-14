"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth/supabase-auth";
import {
  isStripePublishableConfigured,
  StripePaymentSection,
} from "@/components/booking/stripe-payment";
import {
  DEFAULT_PROVISIONAL_HOLD_MINUTES,
  DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
  provisionalNoticeMinutes,
} from "@/lib/booking/provisional-settings";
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

  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [holdNote, setHoldNote] = useState("");
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [remainSec, setRemainSec] = useState<number | null>(null);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [paymentMinutes, setPaymentMinutes] = useState(
    DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
  );
  const [bookingNumber, setBookingNumber] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const [stripeTotal, setStripeTotal] = useState<number | null>(null);
  const [stripeFailed, setStripeFailed] = useState(false);
  const stripeIntentForRef = useRef<string | null>(null);
  const stripeMode = isStripePublishableConfigured() && !stripeFailed;
  const [authChecked, setAuthChecked] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const holdStartedRef = useRef<string | null>(null);

  const guestValid =
    guestName.trim().length > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim()) &&
    guestPhone.trim().length > 0;
  const guestPayload = isGuest
    ? {
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
      }
    : {};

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

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("ento-guest");
      if (saved) {
        const g = JSON.parse(saved) as {
          name?: string;
          email?: string;
          phone?: string;
        };
        if (g.name) setGuestName(g.name);
        if (g.email) setGuestEmail(g.email);
        if (g.phone) setGuestPhone(g.phone);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "ento-guest",
        JSON.stringify({ name: guestName, email: guestEmail, phone: guestPhone }),
      );
    } catch {
      /* ignore */
    }
  }, [guestName, guestEmail, guestPhone]);

  const cardCheck = { ok: Boolean(payUrl) };
  const canPay = cardCheck.ok;

  // ログイン状態確認。ゲストは入力が揃ってから仮押さえする。
  useEffect(() => {
    let alive = true;
    (async () => {
      const session = await getSession();
      if (!alive) return;
      setIsGuest(!session);
      setAuthChecked(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!day || !slot || !startIso || !authChecked) return;
    if (isGuest && !guestValid) return;
    const holdKey = isGuest ? guestEmail.trim().toLowerCase() : "member";
    if (holdStartedRef.current === holdKey) return;
    const timer = window.setTimeout(() => {
      if (holdStartedRef.current === holdKey) return;
      holdStartedRef.current = holdKey;
      void (async () => {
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
            ...guestPayload,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          holdExpiresAt?: string;
          holdMinutes?: number;
          bookingNumber?: string;
          bookingId?: string;
        };
        if (!res.ok || !json.ok) {
          holdStartedRef.current = null;
          setError(json.error || "仮押さえに失敗しました。");
          setHoldNote("");
          setHoldExpiresAt(null);
          return;
        }
        setError("");
        setHoldExpiresAt(json.holdExpiresAt ?? null);
        if (json.bookingId) setBookingId(json.bookingId);
        if (json.bookingNumber) setBookingNumber(json.bookingNumber);
        setHoldNote(
          `この枠を${json.holdMinutes || DEFAULT_PROVISIONAL_HOLD_MINUTES}分間仮押さえしています。仮予約に進まない場合、自動で解除されます。`,
        );
      })();
    }, isGuest ? 800 : 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, slot, startIso, authChecked, isGuest, guestValid, guestEmail]);

  // 確認画面を開いている間は仮押さえを自動延長する（4分ごと）
  useEffect(() => {
    if (!day || !slot || !startIso || !holdExpiresAt) return;
    const id = window.setInterval(
      async () => {
        try {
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
              ...guestPayload,
            }),
          });
          const json = (await res.json()) as {
            ok?: boolean;
            holdExpiresAt?: string;
            bookingId?: string;
          };
          if (res.ok && json.ok && json.holdExpiresAt) {
            setHoldExpiresAt(json.holdExpiresAt);
            if (json.bookingId) setBookingId(json.bookingId);
            setError("");
          }
        } catch {
          // 次回の延長で回復を試みる
        }
      },
      4 * 60 * 1000,
    );
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, slot, startIso, Boolean(holdExpiresAt)]);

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

  useEffect(() => {
    if (!total) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/payments/airpay?amount=${Math.floor(total)}`);
        const json = (await res.json()) as {
          url?: string | null;
          paymentMinutes?: number;
        };
        if (!alive) return;
        setPayUrl(json.url || null);
        if (json.paymentMinutes) setPaymentMinutes(json.paymentMinutes);
      } catch {
        if (alive) setPayUrl(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [total]);

  // Stripe: 仮押さえが取れたら PaymentIntent を用意し、同じ画面でカード決済する。
  // 未設定・失敗時は従来のAirペイ導線にフォールバックする。
  useEffect(() => {
    if (!stripeMode || !bookingId) return;
    if (isGuest && !guestValid) return;
    const intentKey = `${bookingId}:${isGuest ? guestEmail.trim().toLowerCase() : "member"}`;
    if (stripeIntentForRef.current === intentKey) return;
    stripeIntentForRef.current = intentKey;
    setStripeClientSecret(null);
    void (async () => {
      try {
        const res = await fetch("/api/payments/stripe/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId,
            guestEmail: isGuest ? guestEmail.trim() : undefined,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          clientSecret?: string;
          total?: number;
          holdExpiresAt?: string;
          bookingNumber?: string;
        };
        if (!res.ok || !json.ok || !json.clientSecret) {
          setStripeFailed(true);
          return;
        }
        setStripeClientSecret(json.clientSecret);
        if (json.total) setStripeTotal(json.total);
        if (json.holdExpiresAt) setHoldExpiresAt(json.holdExpiresAt);
        if (json.bookingNumber) setBookingNumber(json.bookingNumber);
      } catch {
        setStripeFailed(true);
      }
    })();
  }, [stripeMode, bookingId, isGuest, guestValid, guestEmail]);

  function handleStripeSuccess(paymentIntentId: string) {
    const q = new URLSearchParams({
      day,
      slot,
      guests: String(guests),
      aroma: aroma || "イベント",
      swim: swim || "bring",
      total: String(stripeTotal ?? total),
      extra: String(extra),
      payment_intent: paymentIntentId,
    });
    if (bookingNumber) q.set("number", bookingNumber);
    router.push(`/booking/complete?${q.toString()}`);
  }

  async function handlePay() {
    setError("");
    if (!payUrl) {
      setError(
        `この金額（${formatYen(total)}）のAirペイ決済リンクが未設定です。`,
      );
      return;
    }
    if (isGuest && !guestValid) {
      setError("お名前・メールアドレス・電話番号を正しく入力してください。");
      return;
    }
    const popup = window.open("about:blank", "_blank");
    setPaying(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "provisional",
          startIso,
          guests,
          aroma: aroma || "イベント",
          swim: swim || "bring",
          total,
          extra,
          postId: postId || undefined,
          eventSlug: eventSlug || undefined,
          ...guestPayload,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        payUrl?: string;
        paymentMinutes?: number;
        bookingNumber?: string;
        total?: number;
        holdExpiresAt?: string;
      };
      if (!res.ok || !json.ok || !json.payUrl) {
        popup?.close();
        setError(json.error || "仮予約に失敗しました。");
        setPaying(false);
        return;
      }
      if (popup) {
        popup.opener = null;
        popup.location.href = json.payUrl;
      }
      const q = new URLSearchParams({
        day,
        slot,
        guests: String(guests),
        aroma: aroma || "イベント",
        swim: swim || "bring",
        total: String(json.total ?? total),
        extra: String(extra),
        payUrl: json.payUrl,
        minutes: String(json.paymentMinutes || paymentMinutes),
      });
      const number = json.bookingNumber || bookingNumber;
      if (number) q.set("number", number);
      if (json.holdExpiresAt) q.set("until", json.holdExpiresAt);
      if (eventSlug) q.set("event", eventSlug);
      router.push(`/booking/provisional?${q.toString()}`);
    } catch {
      popup?.close();
      setError("仮予約に失敗しました。もう一度お試しください。");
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
        {stripeMode
          ? isEvent
            ? "イベント日時は固定です。内容を確認し、この画面でカード決済すると予約が確定します。"
            : "内容を確認し、この画面でカード決済すると予約が確定します。"
          : isEvent
            ? "イベント日時は固定です。内容を確認し、仮予約してからAirペイでお支払いください。"
            : "内容を確認し、仮予約してからAirペイでお支払いください。"}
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
        {bookingNumber ? (
          <Row label="予約番号" value={bookingNumber} />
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

      {authChecked && isGuest ? (
        <div className="mt-6 border border-white/10 bg-[#1a1714] p-5 sm:p-6">
          <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
            ご予約者情報（ログイン不要）
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#8a8175]">
            予約確認メールをお送りします。入力が揃うと、この枠を仮押さえします。
          </p>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="text-xs text-[#d2cbc0]">お名前（必須）</span>
              <input
                type="text"
                autoComplete="name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="mt-1.5 block w-full border border-white/20 bg-[#12100e] px-3 py-2.5 text-sm text-[#f0ebe3]"
                placeholder="山田 太郎"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#d2cbc0]">
                メールアドレス（必須）
              </span>
              <input
                type="email"
                autoComplete="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="mt-1.5 block w-full border border-white/20 bg-[#12100e] px-3 py-2.5 text-sm text-[#f0ebe3]"
                placeholder="you@example.com"
              />
              {guestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim()) ? (
                <span className="mt-1 block text-xs text-red-300/90">
                  メールアドレスの形式が正しくありません。
                </span>
              ) : null}
            </label>
            <label className="block">
              <span className="text-xs text-[#d2cbc0]">電話番号（必須）</span>
              <input
                type="tel"
                autoComplete="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                className="mt-1.5 block w-full border border-white/20 bg-[#12100e] px-3 py-2.5 text-sm text-[#f0ebe3]"
                placeholder="090-0000-0000"
              />
            </label>
          </div>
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
          {stripeMode ? "お支払い（クレジットカード）" : "仮予約とお支払い"}
        </p>
        {stripeMode ? (
          <div className="mt-4">
            {stripeClientSecret ? (
              <StripePaymentSection
                clientSecret={stripeClientSecret}
                total={stripeTotal ?? total}
                billing={{
                  name: isGuest ? guestName.trim() : undefined,
                  email: isGuest ? guestEmail.trim() : undefined,
                  phone: isGuest ? guestPhone.trim() : undefined,
                }}
                returnPath={`/booking/complete?${new URLSearchParams({
                  day,
                  slot,
                  guests: String(guests),
                  aroma: aroma || "イベント",
                  swim: swim || "bring",
                  total: String(stripeTotal ?? total),
                  extra: String(extra),
                  ...(bookingNumber ? { number: bookingNumber } : {}),
                }).toString()}`}
                disabled={
                  remainSec === 0 ||
                  !holdExpiresAt ||
                  (isGuest && !guestValid)
                }
                onSuccess={handleStripeSuccess}
              />
            ) : (
              <p className="text-sm text-[#b5aea3]">
                {isGuest && !guestValid
                  ? "お名前・メールアドレス・電話番号を入力すると、カード入力欄が表示されます。"
                  : "決済の準備をしています…"}
              </p>
            )}
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-[#d2cbc0]">
              {provisionalNoticeMinutes(paymentMinutes)}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#8a8175]">
              ボタンを押すと仮予約になり、Airペイの決済画面が別タブで開きます。合計{" "}
              {formatYen(total)} の決済リンクを使います。
            </p>
            {!payUrl ? (
              <p className="mt-3 text-xs text-amber-200/80">
                この金額（{formatYen(total)}）のAirペイ決済リンクが未設定です。
              </p>
            ) : null}
          </>
        )}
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
        {!stripeMode ? (
        <Button
          type="button"
          disabled={
            paying ||
            !canPay ||
            remainSec === 0 ||
            !holdExpiresAt ||
            (isGuest && !guestValid) ||
            (!holdNote && Boolean(error))
          }
          className="flex-1 rounded-none bg-[#c4a574] py-6 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884] disabled:opacity-60"
          onClick={handlePay}
        >
          {paying
            ? "仮予約にしています…"
            : remainSec === 0
              ? "仮押さえ期限切れ"
              : "仮予約して決済画面を開く"}
        </Button>
        ) : null}
      </div>
    </div>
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
