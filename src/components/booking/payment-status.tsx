"use client";

import { useEffect, useState } from "react";

/**
 * 完了画面で Stripe の支払い状態を確認して表示する。
 * 3Dセキュア等のリダイレクト戻り（payment_intent 付き）にも対応。
 */
export function PaymentStatus({ paymentIntentId }: { paymentIntentId: string }) {
  const [state, setState] = useState<
    "checking" | "succeeded" | "processing" | "failed"
  >("checking");

  useEffect(() => {
    let alive = true;
    let tries = 0;
    const check = async () => {
      try {
        const res = await fetch(
          `/api/payments/stripe/status?payment_intent=${encodeURIComponent(paymentIntentId)}`,
        );
        const json = (await res.json()) as { paymentStatus?: string };
        if (!alive) return;
        if (json.paymentStatus === "succeeded") {
          setState("succeeded");
        } else if (json.paymentStatus === "processing") {
          setState("processing");
          tries += 1;
          if (tries < 5) window.setTimeout(check, 3000);
        } else {
          setState("failed");
        }
      } catch {
        if (alive) setState("failed");
      }
    };
    void check();
    return () => {
      alive = false;
    };
  }, [paymentIntentId]);

  if (state === "checking") {
    return (
      <p className="mt-6 text-xs text-white/40">お支払い状態を確認しています…</p>
    );
  }
  if (state === "succeeded") {
    return (
      <p className="mt-6 text-xs text-[#c4a574]">
        お支払いが完了し、ご予約が確定しました。確認メールをお送りします。
      </p>
    );
  }
  if (state === "processing") {
    return (
      <p className="mt-6 text-xs text-white/40">
        お支払いを処理中です。完了次第、確認メールをお送りします。
      </p>
    );
  }
  return (
    <p className="mt-6 text-xs text-red-300/90">
      お支払いが完了していません。予約画面からもう一度お手続きください。
    </p>
  );
}
