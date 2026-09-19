"use client";

import Image from "next/image";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  addDays,
  differenceInMinutes,
  format,
  startOfDay,
} from "date-fns";
import { ja } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { getSession, type SessionUser } from "@/lib/auth/supabase-auth";
import {
  activeAromas,
  activeSwimRentals,
  fetchExperienceOptions,
  type ExperienceOption,
} from "@/lib/booking/experience-options";
import { calcBookingTotal, formatYen } from "@/lib/booking/pricing";
import {
  isSlotOccupied,
  type OccupiedSlot,
} from "@/lib/booking/shared";
import { generateDaySlots, parseHm } from "@/lib/booking/slots";
import { DEFAULT_FACILITY } from "@/types/database";

const MIN_GUESTS = 2;
const MAX_GUESTS = 4;
const DAY_COUNT = 3;
const HOUR_HEIGHT = 44;

type SwimChoice = "bring" | string | null;
type SelectedSlot = { dayKey: string; label: string; startIso: string };

function timeToMinutes(hm: string) {
  const [h, m] = hm.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

function formatHourMark(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60) % 24;
  return `${String(h).padStart(2, "0")}:00`;
}

function TimelineGrid({
  days,
  selected,
  onSelect,
  occupied,
}: {
  days: Date[];
  selected: SelectedSlot | null;
  onSelect: (slot: SelectedSlot) => void;
  occupied: OccupiedSlot[];
}) {
  const openMinutes = timeToMinutes(DEFAULT_FACILITY.open_time);
  let closeMinutes = timeToMinutes(DEFAULT_FACILITY.close_time);
  if (closeMinutes <= openMinutes) closeMinutes += 24 * 60;
  const spanMinutes = closeMinutes - openMinutes;
  const gridHeight = (spanMinutes / 60) * HOUR_HEIGHT;

  const hourMarks: number[] = [];
  for (
    let m = Math.ceil(openMinutes / 60) * 60;
    m <= closeMinutes;
    m += 60
  ) {
    hourMarks.push(m);
  }

  const slotsByDay = days.map((day) => ({
    day,
    dayKey: format(day, "yyyy-MM-dd"),
    slots: generateDaySlots(day, DEFAULT_FACILITY, []),
  }));

  return (
    <div className="overflow-x-auto border border-white/10 bg-[#1a1714]">
      <div
        className="min-w-[640px]"
        style={{
          display: "grid",
          gridTemplateColumns: `56px repeat(${DAY_COUNT}, minmax(0, 1fr))`,
        }}
      >
        <div className="border-b border-white/10 px-2 py-3 text-[10px] text-[#8a8175]">
          JST
        </div>
        {days.map((day) => (
          <div
            key={day.toISOString()}
            className="border-b border-l border-white/10 px-2 py-3 text-center"
          >
            <p className="text-[10px] text-[#8a8175]">
              {format(day, "E", { locale: ja })}
            </p>
            <p className="mt-0.5 font-serif text-lg text-[#f0ebe3]">
              {format(day, "M/d")}
            </p>
          </div>
        ))}

        <div className="relative" style={{ height: gridHeight }}>
          {hourMarks.map((m) => {
            const top = ((m - openMinutes) / 60) * HOUR_HEIGHT - 6;
            return (
              <div
                key={m}
                className="absolute right-2 text-[10px] text-[#8a8175]"
                style={{ top }}
              >
                {formatHourMark(m)}
              </div>
            );
          })}
        </div>

        {slotsByDay.map(({ day, dayKey, slots }) => (
          <div
            key={dayKey}
            className="relative border-l border-white/10"
            style={{ height: gridHeight }}
          >
            {hourMarks.map((m) => (
              <div
                key={m}
                className="pointer-events-none absolute inset-x-0 border-t border-white/5"
                style={{ top: ((m - openMinutes) / 60) * HOUR_HEIGHT }}
              />
            ))}
            {slots.map((slot) => {
              const top =
                (differenceInMinutes(
                  slot.start,
                  parseHm(day, DEFAULT_FACILITY.open_time),
                ) *
                  HOUR_HEIGHT) /
                60;
              const height =
                (DEFAULT_FACILITY.slot_duration_minutes * HOUR_HEIGHT) / 60;
              const isSelected =
                selected?.dayKey === dayKey && selected.label === slot.label;
              const isPast = slot.end <= new Date();
              const isBlocked = isSlotOccupied(
                slot.start,
                slot.occupiedUntil,
                occupied,
              );
              const disabled = isPast || isBlocked;

              return (
                <button
                  key={slot.label}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onSelect({
                      dayKey,
                      label: slot.label,
                      startIso: slot.start.toISOString(),
                    })
                  }
                  className={`absolute inset-x-1 z-10 overflow-hidden rounded-md px-2 py-1.5 text-left transition ${
                    disabled
                      ? "cursor-not-allowed bg-white/5 text-white/20"
                      : isSelected
                        ? "bg-[#c4a574] text-[#161410] shadow-lg ring-2 ring-[#c4a574]/40"
                        : "bg-[#5b7cfa]/85 text-white hover:bg-[#6b8aff]"
                  }`}
                  style={{ top, height: Math.max(height - 4, 36) }}
                >
                  <p className="text-[10px] font-medium leading-tight sm:text-[11px]">
                    {isBlocked ? "埋" : isPast ? "済" : "空き"}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-tight opacity-90">
                    {slot.label.replace(" – ", "–")}
                  </p>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <>
          <SiteHeader />
          <main className="mx-auto max-w-3xl px-4 py-28 text-center text-sm text-[#b5aea3]">
            読み込み中…
          </main>
        </>
      }
    >
      <BookingPageInner />
    </Suspense>
  );
}

function BookingPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventSlug = searchParams.get("event");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [rangeStart, setRangeStart] = useState(() => startOfDay(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const [guests, setGuests] = useState(MIN_GUESTS);
  const [options, setOptions] = useState<ExperienceOption[]>([]);
  const [aromaId, setAromaId] = useState<string>("");
  const [swimChoice, setSwimChoice] = useState<SwimChoice>(null);
  const [occupied, setOccupied] = useState<OccupiedSlot[]>([]);
  const [eventTitle, setEventTitle] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const session = await getSession();
      if (!session) {
        const next = eventSlug
          ? `/booking?event=${encodeURIComponent(eventSlug)}`
          : "/booking";
        router.replace(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      if (!alive) return;
      setUser(session);
      setAuthReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [router, eventSlug]);

  useEffect(() => {
    if (!eventSlug) {
      setEventTitle(null);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/events/${encodeURIComponent(eventSlug)}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          title?: string;
          confirmHref?: string | null;
        };
        if (!alive) return;
        if (json.title) setEventTitle(json.title);
        if (json.confirmHref) {
          router.replace(json.confirmHref);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, [eventSlug, router]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const next = await fetchExperienceOptions();
      if (!alive) return;
      setOptions(next);
      const aromas = activeAromas(next);
      setAromaId((prev) =>
        aromas.some((a) => a.id === prev) ? prev : aromas[0]?.id || "",
      );
      const rentals = activeSwimRentals(next);
      setSwimChoice((prev) => {
        if (prev === "bring") return prev;
        if (prev && rentals.some((r) => r.id === prev)) return prev;
        return null;
      });
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const from = rangeStart.toISOString();
      const to = addDays(rangeStart, DAY_COUNT).toISOString();
      try {
        const res = await fetch(
          `/api/bookings/occupied?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        );
        const json = (await res.json()) as { occupied?: OccupiedSlot[] };
        if (alive) setOccupied(json.occupied || []);
      } catch {
        if (alive) setOccupied([]);
      }
    };
    void load();
    const id = window.setInterval(() => {
      void load();
    }, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [rangeStart]);

  const days = useMemo(
    () => Array.from({ length: DAY_COUNT }, (_, i) => addDays(rangeStart, i)),
    [rangeStart],
  );

  const aromas = useMemo(() => activeAromas(options), [options]);
  const swimRentals = useMemo(() => activeSwimRentals(options), [options]);
  const selectedAroma = aromas.find((a) => a.id === aromaId);
  const selectedRental =
    swimChoice && swimChoice !== "bring"
      ? swimRentals.find((r) => r.id === swimChoice)
      : undefined;

  const selectedOptions = [
    ...(selectedAroma ? [selectedAroma] : []),
    ...(selectedRental ? [selectedRental] : []),
  ];

  const pricing = calcBookingTotal({
    settings: DEFAULT_FACILITY,
    guestCount: guests,
    options: selectedOptions,
    menus: [],
  });

  const canSubmit = Boolean(selectedSlot && selectedAroma && swimChoice);

  if (!authReady || !user) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-28 text-center text-sm text-[#b5aea3]">
          ログイン状態を確認しています…
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
        <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">ご予約</p>
        <h1 className="mt-3 font-serif text-3xl text-[#f7f3ec] sm:text-4xl">
          日時と体験を選ぶ
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#b5aea3]">
          {user.name}{" "}
          様、こんにちは。日時・人数・香り・水着を選んで、内容確認へお進みください。
        </p>

        {eventSlug ? (
          <div className="mt-6 border border-[#c4a574]/35 bg-[#1e1a16] px-4 py-3 text-sm text-[#d2cbc0]">
            <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
              お知らせからのご予約
            </p>
            <p className="mt-1">
              {eventTitle || eventSlug}
              <Link
                href={`/events/${encodeURIComponent(eventSlug)}`}
                className="ml-3 text-xs text-[#c4a574] underline-offset-4 hover:underline"
              >
                お知らせを見る
              </Link>
            </p>
          </div>
        ) : null}

        <section className="mt-10 space-y-10 sm:mt-12 sm:space-y-12">
          <div>
            <div className="flex items-center justify-between gap-3">
              <Label className="text-[#d2cbc0]">空き状況（3日分）</Label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="前の3日"
                  className="inline-flex size-9 items-center justify-center border border-white/15 text-[#d2cbc0] hover:border-white/30"
                  onClick={() => {
                    setRangeStart((d) => addDays(d, -DAY_COUNT));
                    setSelectedSlot(null);
                  }}
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="次の3日"
                  className="inline-flex size-9 items-center justify-center border border-white/15 text-[#d2cbc0] hover:border-white/30"
                  onClick={() => {
                    setRangeStart((d) => addDays(d, DAY_COUNT));
                    setSelectedSlot(null);
                  }}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#8a8175]">
              色付きの枠がご予約可能な時間です（2時間利用＋30分整備）。営業は7:30〜24:30です。確認画面に進むと約10分間の仮押さえが入ります。
            </p>
            <div className="mt-4">
              <TimelineGrid
                days={days}
                selected={selectedSlot}
                onSelect={setSelectedSlot}
                occupied={occupied}
              />
            </div>
            {selectedSlot ? (
              <p className="mt-3 text-sm text-[#c4a574]">
                選択中：{selectedSlot.dayKey} {selectedSlot.label}
              </p>
            ) : null}
          </div>

          <div>
            <Label className="text-[#d2cbc0]">人数（2〜4名）</Label>
            <p className="mt-2 text-xs text-[#8a8175]">
              基本料金は2名様まで。3名様以降は1名につき{" "}
              {formatYen(DEFAULT_FACILITY.extra_guest_price_yen)} の追加料金です。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.from(
                { length: MAX_GUESTS - MIN_GUESTS + 1 },
                (_, i) => MIN_GUESTS + i,
              ).map((n) => {
                const extra =
                  Math.max(0, n - DEFAULT_FACILITY.base_guests) *
                  DEFAULT_FACILITY.extra_guest_price_yen;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setGuests(n)}
                    className={`min-w-[7.5rem] border px-3 py-3 text-left transition ${
                      guests === n
                        ? "border-[#c4a574] bg-[#c4a574]/15 text-[#c4a574]"
                        : "border-white/15 text-[#d2cbc0] hover:border-white/30"
                    }`}
                  >
                    <p className="text-sm">{n}名</p>
                    <p className="mt-1 text-[10px] opacity-80">
                      追加料金 {formatYen(extra)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label className="text-[#d2cbc0]">香りを選ぶ</Label>
            <p className="mt-2 text-xs leading-relaxed text-[#8a8175]">
              ロウリュにのせる、やわらかな香りです。カードを見比べてお選びください。
            </p>
            {aromas.length === 0 ? (
              <p className="mt-4 text-sm text-[#8a8175]">
                現在選べる香りがありません。CMSの体験オプションをご確認ください。
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
                {aromas.map((a) => {
                  const selected = aromaId === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAromaId(a.id)}
                      className={`group overflow-hidden border text-left transition ${
                        selected
                          ? "border-[#c4a574] ring-1 ring-[#c4a574]/40"
                          : "border-white/15 hover:border-white/30"
                      }`}
                    >
                      <div className="relative aspect-[3/4]">
                        <Image
                          src={a.image || "/images/aroma-citrus-v2.png"}
                          alt={`${a.name}の香りイメージ`}
                          fill
                          className="object-cover transition duration-500 group-hover:scale-[1.03]"
                          sizes="(max-width:640px) 100vw, 33vw"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4">
                          <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
                            FRAGRANCE
                          </p>
                          <p className="mt-1 font-serif text-xl text-white">
                            {a.name}
                          </p>
                          {a.price_yen > 0 ? (
                            <p className="mt-1 text-xs text-white/70">
                              {formatYen(a.price_yen)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="space-y-2 bg-[#0d0d0d] p-4">
                        {a.tagline ? (
                          <p className="text-xs leading-relaxed text-[#c4a574]/90">
                            {a.tagline}
                          </p>
                        ) : null}
                        {a.description ? (
                          <p className="text-xs leading-relaxed text-[#b5aea3]">
                            {a.description}
                          </p>
                        ) : null}
                        {a.notes ? (
                          <p className="text-[10px] text-[#8a8175]">{a.notes}</p>
                        ) : null}
                        {selected ? (
                          <p className="text-[10px] tracking-widest text-[#c4a574]">
                            選択中
                          </p>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label className="text-[#d2cbc0]">水着について（必須）</Label>
            <p className="mt-2 text-sm leading-relaxed text-[#b5aea3]">
              当施設では水着の着用をお願いしております。ご持参いただくか、レンタルをご利用ください。
            </p>
            <div className="mt-4 overflow-hidden border border-white/15">
              <div className="grid sm:grid-cols-2">
                <div className="relative aspect-[4/5] sm:aspect-auto sm:min-h-[280px]">
                  <Image
                    src="/images/swimsuit-wear.png"
                    alt="水着を着用したカップルのイメージ"
                    fill
                    className="object-cover object-top"
                    sizes="(max-width:640px) 100vw, 50vw"
                  />
                </div>
                <div className="space-y-3 bg-[#0d0d0d] p-5">
                  <p className="text-xs text-[#8a8175]">
                    どちらか一方を必ず選択してください。
                  </p>
                  <button
                    type="button"
                    onClick={() => setSwimChoice("bring")}
                    className={`w-full border px-4 py-4 text-left transition ${
                      swimChoice === "bring"
                        ? "border-[#c4a574] bg-[#c4a574]/10"
                        : "border-white/15 hover:border-white/30"
                    }`}
                  >
                    <p className="text-sm text-[#f0ebe3]">水着を持参する</p>
                    <p className="mt-1 text-xs text-[#8a8175]">追加料金なし</p>
                  </button>
                  {swimRentals.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSwimChoice(r.id)}
                      className={`w-full border px-4 py-4 text-left transition ${
                        swimChoice === r.id
                          ? "border-[#c4a574] bg-[#c4a574]/10"
                          : "border-white/15 hover:border-white/30"
                      }`}
                    >
                      <p className="text-sm text-[#f0ebe3]">{r.name}</p>
                      <p className="mt-1 text-xs text-[#8a8175]">
                        {formatYen(r.price_yen)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="border border-white/15 p-5 sm:p-6">
            <p className="text-[10px] tracking-[0.2em] text-[#8a8175]">
              お支払い合計
            </p>
            <p className="mt-2 font-serif text-3xl text-[#f7f3ec] sm:text-4xl">
              {formatYen(pricing.total)}
            </p>
            <ul className="mt-3 space-y-1 text-xs text-[#8a8175]">
              <li>基本料金 {formatYen(pricing.sessionBase)}</li>
              <li>追加料金 {formatYen(pricing.extraGuestFee)}</li>
              {pricing.optionsAmount > 0 ? (
                <li>オプション {formatYen(pricing.optionsAmount)}</li>
              ) : null}
            </ul>
          </div>

          <Button
            type="button"
            className="w-full rounded-none bg-[#c4a574] py-6 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884]"
            disabled={!canSubmit}
            onClick={() => {
              if (!selectedAroma || !selectedSlot || !swimChoice) return;
              const swimParam =
                swimChoice === "bring" ? "bring" : swimChoice;
              const q = new URLSearchParams({
                day: selectedSlot.dayKey,
                slot: selectedSlot.label,
                start: selectedSlot.startIso,
                guests: String(guests),
                aroma: selectedAroma.name,
                aromaId: selectedAroma.id,
                swim: swimParam,
                swimLabel:
                  swimChoice === "bring"
                    ? "水着持参"
                    : selectedRental?.name || "水着レンタル",
                total: String(pricing.total),
                extra: String(pricing.extraGuestFee),
                base: String(pricing.sessionBase),
                options: String(pricing.optionsAmount),
              });
              router.push(`/booking/confirm?${q.toString()}`);
            }}
          >
            内容確認へ進む
          </Button>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
