"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  buildEventConfirmHref,
  eventCapacity,
  eventUnitPrice,
  formatEventPrice,
  type EventCheckoutPost,
} from "@/lib/booking/event-checkout";

type Props = {
  post: EventCheckoutPost;
  remaining: number;
  note?: string | null;
  eventDate: string;
  eventTime: string;
};

export function EventBookingCta({
  post,
  remaining,
  note,
  eventDate,
  eventTime,
}: Props) {
  const capacity = eventCapacity(post);
  const unit = eventUnitPrice(post);
  const maxSelectable = Math.max(0, remaining);
  const [guests, setGuests] = useState(1);

  const count = Math.min(maxSelectable, Math.max(1, guests));
  const total = unit * count;
  const href = useMemo(
    () => (maxSelectable > 0 ? buildEventConfirmHref(post, count) : null),
    [post, count, maxSelectable],
  );

  return (
    <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
      <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">ご予約</p>
      <dl className="mt-4 space-y-2 text-sm text-white/75">
        {eventDate ? (
          <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
            <dt className="text-white/45">日時</dt>
            <dd>
              {eventDate.replace(/-/g, "/")}
              {eventTime ? ` ${eventTime}` : ""}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
          <dt className="text-white/45">料金（1名）</dt>
          <dd className="font-serif text-lg text-[#f7f3ec]">
            {formatEventPrice(unit)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
          <dt className="text-white/45">定員</dt>
          <dd>
            {capacity}名（残り {remaining}名）
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-sm leading-relaxed text-white/70">
        {note?.trim() ||
          "人数を選んで予約できます（1名から）。ログイン後、お支払いへ進みます。"}
      </p>

      {maxSelectable <= 0 ? (
        <p className="mt-5 text-sm text-amber-200/80">満席です。</p>
      ) : (
        <>
          <label className="mt-5 block">
            <span className="text-[10px] tracking-wider text-white/45">
              予約人数
            </span>
            <select
              value={count}
              onChange={(e) => setGuests(Number(e.target.value) || 1)}
              className="mt-2 flex h-10 w-full max-w-[12rem] rounded-none border border-white/20 bg-[#12100e] px-3 text-sm text-white"
            >
              {Array.from({ length: maxSelectable }, (_, i) => i + 1).map(
                (n) => (
                  <option key={n} value={n}>
                    {n}名
                  </option>
                ),
              )}
            </select>
          </label>
          <p className="mt-3 text-sm text-white/60">
            合計{" "}
            <span className="font-serif text-xl text-[#f7f3ec]">
              {formatEventPrice(total)}
            </span>
            <span className="ml-2 text-xs text-white/40">
              （{formatEventPrice(unit)} × {count}名）
            </span>
          </p>
          {href ? (
            <Link
              href={href}
              className="mt-5 inline-flex items-center justify-center bg-[#c4a574] px-6 py-3 text-sm text-[#161410] transition hover:bg-[#d4b884]"
            >
              予約する
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
