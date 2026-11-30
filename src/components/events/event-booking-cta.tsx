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

export type EventOccurrenceChoice = {
  startIso: string;
  label: string;
  remaining: number;
  past: boolean;
};

type Props = {
  post: EventCheckoutPost;
  occurrences: EventOccurrenceChoice[];
  note?: string | null;
  recurrenceLabel?: string | null;
};

export function EventBookingCta({
  post,
  occurrences,
  note,
  recurrenceLabel,
}: Props) {
  const capacity = eventCapacity(post);
  const unit = eventUnitPrice(post);
  const firstOpen =
    occurrences.find((item) => !item.past && item.remaining > 0) ||
    occurrences[0];
  const [selectedIso, setSelectedIso] = useState(firstOpen?.startIso || "");
  const [guests, setGuests] = useState(1);

  const selected =
    occurrences.find((item) => item.startIso === selectedIso) || firstOpen;
  const maxSelectable = Math.max(0, selected?.remaining || 0);
  const count = Math.min(maxSelectable || 1, Math.max(1, guests));
  const total = unit * count;
  const bookable = Boolean(selected && !selected.past && maxSelectable > 0);
  const href = useMemo(
    () =>
      bookable && selected
        ? buildEventConfirmHref(post, count, selected.startIso)
        : null,
    [bookable, post, count, selected],
  );

  return (
    <div className="mt-12 border border-white/15 bg-[#1a1714] p-6">
      <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">ご予約</p>
      <dl className="mt-4 space-y-2 text-sm text-white/75">
        {recurrenceLabel ? (
          <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
            <dt className="text-white/45">開催</dt>
            <dd className="text-right">{recurrenceLabel}</dd>
          </div>
        ) : selected ? (
          <div className="flex justify-between gap-4 border-b border-white/10 pb-2">
            <dt className="text-white/45">日時</dt>
            <dd>{selected.label}</dd>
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
            {capacity}名
            {selected ? `（残り ${selected.remaining}名）` : ""}
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-sm leading-relaxed text-white/70">
        {note?.trim() ||
          "人数を選んで予約できます（1名から）。ログイン後、お支払いへ進みます。"}
      </p>

      {occurrences.length > 1 ? (
        <label className="mt-5 block">
          <span className="text-[10px] tracking-wider text-white/45">
            開催日
          </span>
          <select
            value={selected?.startIso || ""}
            onChange={(e) => {
              setSelectedIso(e.target.value);
              setGuests(1);
            }}
            className="mt-2 flex h-10 w-full rounded-none border border-white/20 bg-[#12100e] px-3 text-sm text-white"
          >
            {occurrences.map((item) => (
              <option key={item.startIso} value={item.startIso}>
                {item.label}
                {item.past
                  ? "（終了）"
                  : item.remaining <= 0
                    ? "（満席）"
                    : `（残り${item.remaining}名）`}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {selected?.past ? (
        <p className="mt-5 text-sm text-amber-200/80">この開催は終了しています。</p>
      ) : maxSelectable <= 0 ? (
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
