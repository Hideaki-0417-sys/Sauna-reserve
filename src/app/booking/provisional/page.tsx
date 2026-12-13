import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";
import { formatTokyoDeadline } from "@/lib/booking/business-days";
import {
  DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
  provisionalNoticeMinutes,
} from "@/lib/booking/provisional-settings";
import { formatYen } from "@/lib/booking/pricing";
import { cn } from "@/lib/utils";

export default async function BookingProvisionalPage({
  searchParams,
}: {
  searchParams: Promise<{
    slot?: string;
    day?: string;
    guests?: string;
    aroma?: string;
    swim?: string;
    total?: string;
    extra?: string;
    payUrl?: string;
    minutes?: string;
    number?: string;
    until?: string;
    event?: string;
  }>;
}) {
  const sp = await searchParams;
  const swimLabel =
    sp.swim === "rental"
      ? "水着レンタル"
      : sp.swim === "bring"
        ? "水着持参"
        : sp.swim || "";
  const total = sp.total ? Number(sp.total) : null;
  const minutes = Math.max(1, Number(sp.minutes) || DEFAULT_PROVISIONAL_PAYMENT_MINUTES);
  const until = sp.until ? new Date(sp.until) : null;
  const untilLabel =
    until && !Number.isNaN(until.getTime()) ? formatTokyoDeadline(until) : "";
  const payUrl = parseAirpayPaymentUrl(sp.payUrl).url;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-4 py-24 sm:px-6 sm:py-28">
        <p className="text-center text-[10px] tracking-[0.28em] text-[#c4a574]/80">
          仮予約
        </p>
        <h1 className="mt-4 text-center font-serif text-3xl text-white sm:text-4xl">
          仮予約を受け付けました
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
          {total !== null && !Number.isNaN(total) ? (
            <p className="border-t border-white/10 pt-3 font-serif text-2xl text-[#f7f3ec]">
              {formatYen(total)}
            </p>
          ) : null}
        </div>
        <p className="mt-6 text-sm leading-relaxed text-[#d2cbc0]">
          {provisionalNoticeMinutes(minutes)}
        </p>
        {untilLabel ? (
          <p className="mt-2 text-sm text-[#c4a574]">
            確認の期限は {untilLabel} です。
          </p>
        ) : null}
        {payUrl ? (
          <a
            href={payUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex w-full items-center justify-center bg-[#c4a574] px-4 py-3 text-center text-xs tracking-[0.14em] text-[#161410] hover:bg-[#d4b884]"
          >
            クレジットカードで決済する（Airペイ）
          </a>
        ) : null}
        <p className="mt-3 text-xs leading-relaxed text-white/40">
          決済画面を閉じた場合は、上のボタンからもう一度開けます。支払いのあとに、この画面で押すボタンはありません。
        </p>
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/reservations"
            className={cn(
              buttonVariants(),
              "rounded-none bg-transparent px-8 text-xs tracking-[0.18em] text-[#c4a574] underline-offset-4 hover:underline",
            )}
          >
            予約内容を見る
          </Link>
          <Link
            href={sp.event ? `/events/${encodeURIComponent(sp.event)}` : "/"}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "rounded-none border-white/20 px-8 text-xs tracking-widest text-[#d2cbc0]",
            )}
          >
            {sp.event ? "お知らせへ戻る" : "トップへ戻る"}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
