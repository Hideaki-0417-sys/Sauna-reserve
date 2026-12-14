import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { PaymentStatus } from "@/components/booking/payment-status";
import { buttonVariants } from "@/components/ui/button";
import { formatYen } from "@/lib/booking/pricing";
import { cn } from "@/lib/utils";

export default async function BookingCompletePage({
  searchParams,
}: {
  searchParams: Promise<{
    demo?: string;
    slot?: string;
    day?: string;
    guests?: string;
    aroma?: string;
    swim?: string;
    total?: string;
    extra?: string;
    number?: string;
    payment_intent?: string;
    redirect_status?: string;
    from?: string;
  }>;
}) {
  const sp = await searchParams;
  const swimLabel =
    sp.swim === "rental"
      ? "水着レンタル"
      : sp.swim === "bring"
        ? "水着持参"
        : "";
  const total = sp.total ? Number(sp.total) : null;
  const extra = sp.extra ? Number(sp.extra) : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-4 py-24 text-center sm:px-6 sm:py-28">
        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]/80">
          予約完了
        </p>
        <h1 className="mt-4 font-serif text-3xl text-white sm:text-4xl">
          ご予約を受け付けました
        </h1>
        <div className="mt-8 space-y-2 border border-white/10 bg-[#1a1714] px-6 py-6 text-left text-sm leading-relaxed text-white/70">
          {sp.number ? (
            <p>
              <span className="text-white/40">予約番号　</span>
              {sp.number}
            </p>
          ) : null}
          {sp.day && sp.slot ? (
            <p>
              <span className="text-white/40">日時　</span>
              {sp.day} {sp.slot}
            </p>
          ) : null}
          {sp.guests ? (
            <p>
              <span className="text-white/40">人数　</span>
              {sp.guests}名様
            </p>
          ) : null}
          {extra !== null && !Number.isNaN(extra) ? (
            <p>
              <span className="text-white/40">追加料金　</span>
              {formatYen(extra)}
            </p>
          ) : null}
          {sp.aroma ? (
            <p>
              <span className="text-white/40">香り　</span>
              {sp.aroma}
            </p>
          ) : null}
          {swimLabel ? (
            <p>
              <span className="text-white/40">水着　</span>
              {swimLabel}
            </p>
          ) : null}
          <p>
            <span className="text-white/40">お支払い　</span>
            クレジットカード
          </p>
          {total !== null && !Number.isNaN(total) ? (
            <p className="border-t border-white/10 pt-3 font-serif text-2xl text-[#f7f3ec]">
              {formatYen(total)}
            </p>
          ) : null}
        </div>
        {sp.payment_intent ? (
          <PaymentStatus paymentIntentId={sp.payment_intent} />
        ) : (
          <p className="mt-6 text-xs text-white/40">
            {sp.demo
              ? "デモ確定です。本番では決済完了後に確認メールをお送りします。"
              : "確認内容をメールでお送りしました。"}
          </p>
        )}
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/reservations"
            className={cn(
              buttonVariants(),
              "rounded-none bg-[#c4a574] px-8 text-xs tracking-[0.18em] text-black hover:bg-[#d4b884]",
            )}
          >
            予約内容を見る
          </Link>
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-none border-white/20 px-8 text-xs tracking-widest text-[#d2cbc0]",
            )}
          >
            トップへ戻る
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
