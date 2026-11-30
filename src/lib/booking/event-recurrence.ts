import { toTokyoDate, toTokyoTime } from "@/lib/booking/event-checkout";

/** 毎週繰り返しの上限（約2年）。 */
export const EVENT_RECURRENCE_CAP = 104;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type EventRecurrenceSource = {
  booking_start_at?: string | null;
  booking_recurring?: boolean | null;
  booking_recurrence_until?: string | null;
  booking_recurrence_count?: number | null;
};

export type RecurrenceFields = {
  booking_recurring: boolean;
  booking_recurrence_until: string | null;
  booking_recurrence_count: number | null;
};

export function isMissingRecurrenceColumn(message: string) {
  return (
    message.includes("booking_recurring") ||
    message.includes("booking_recurrence_until") ||
    message.includes("booking_recurrence_count")
  );
}

function tokyoWeekday(date: Date) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    weekday: "short",
  }).format(date);
}

export function formatOccurrenceLabel(start: Date) {
  const date = toTokyoDate(start.toISOString()).replace(/-/g, "/");
  const time = toTokyoTime(start.toISOString());
  return `${date}（${tokyoWeekday(start)}）${time}`;
}

/** 定期開催の表示用。単発なら null。 */
export function recurrenceSummary(post: EventRecurrenceSource): string | null {
  if (!post.booking_recurring || !post.booking_start_at) return null;
  const start = new Date(post.booking_start_at);
  if (Number.isNaN(start.getTime())) return null;
  const head = `毎週${tokyoWeekday(start)}曜 ${toTokyoTime(start.toISOString())}`;
  if (post.booking_recurrence_count) {
    return `${head} · 全${post.booking_recurrence_count}回`;
  }
  if (post.booking_recurrence_until) {
    const until = String(post.booking_recurrence_until).slice(0, 10).replace(/-/g, "/");
    return `${head} · ${until}まで`;
  }
  return head;
}

/**
 * 保存する定期開催の値。単発はすべてオフ。
 * 定期は終了日か回数のどちらか一方。
 */
export function resolveRecurrenceFields(input: {
  bookingEnabled: boolean;
  bookingStartAt: string | null;
  recurring: boolean;
  until: string | null;
  count: number | null;
}): { error: string } | RecurrenceFields {
  if (!input.bookingEnabled || !input.recurring) {
    return {
      booking_recurring: false,
      booking_recurrence_until: null,
      booking_recurrence_count: null,
    };
  }

  if (!input.bookingStartAt) {
    return { error: "定期開催では、最初の開催日時を設定してください。" };
  }
  const start = new Date(input.bookingStartAt);
  if (Number.isNaN(start.getTime())) {
    return { error: "開催日時が不正です。" };
  }

  const until = (input.until || "").trim().slice(0, 10);
  const hasUntil = /^\d{4}-\d{2}-\d{2}$/.test(until);
  const countNum = Number(input.count);
  const hasCount = input.count != null && Number.isFinite(countNum) && countNum > 0;

  if (hasUntil && hasCount) {
    return {
      error: "定期開催では、終了日か回数のどちらか一方だけを指定してください。",
    };
  }
  if (!hasUntil && !hasCount) {
    return {
      error: "定期開催では、終了日か回数のどちらか一方を指定してください。",
    };
  }

  if (hasCount) {
    const count = Math.floor(countNum);
    if (count < 2 || count > EVENT_RECURRENCE_CAP) {
      return { error: `回数は2〜${EVENT_RECURRENCE_CAP}で指定してください。` };
    }
    return {
      booking_recurring: true,
      booking_recurrence_until: null,
      booking_recurrence_count: count,
    };
  }

  const secondKey = toTokyoDate(new Date(start.getTime() + WEEK_MS).toISOString());
  if (until < secondKey) {
    return {
      error: `終了日は2回目（${secondKey.replace(/-/g, "/")}）以降にしてください。`,
    };
  }
  const afterCap = new Date(start.getTime() + EVENT_RECURRENCE_CAP * WEEK_MS);
  if (toTokyoDate(afterCap.toISOString()) <= until) {
    return {
      error: `終了日が遠すぎます。毎週だと${EVENT_RECURRENCE_CAP}回（約2年）までです。`,
    };
  }

  return {
    booking_recurring: true,
    booking_recurrence_until: until,
    booking_recurrence_count: null,
  };
}

/** 初回を含む開催日時。定期でなければ1件。 */
export function listEventOccurrences(post: EventRecurrenceSource): Date[] {
  if (!post.booking_start_at) return [];
  const first = new Date(post.booking_start_at);
  if (Number.isNaN(first.getTime())) return [];

  if (!post.booking_recurring) return [first];

  const count =
    post.booking_recurrence_count != null
      ? Math.min(
          EVENT_RECURRENCE_CAP,
          Math.max(0, Math.floor(Number(post.booking_recurrence_count) || 0)),
        )
      : null;
  const until = post.booking_recurrence_until
    ? String(post.booking_recurrence_until).slice(0, 10)
    : "";
  if (!count && !until) return [first];

  const starts: Date[] = [];
  for (let i = 0; i < EVENT_RECURRENCE_CAP; i++) {
    if (count != null && i >= count) break;
    const start = new Date(first.getTime() + i * WEEK_MS);
    if (until && toTokyoDate(start.toISOString()) > until) break;
    starts.push(start);
  }
  return starts;
}

/** 公開ページに出す開催。定期はこれから先だけ、単発は終了後も1件残す。 */
export function visibleEventOccurrences(
  post: EventRecurrenceSource,
  now = new Date(),
) {
  const at = now.getTime();
  return listEventOccurrences(post)
    .filter((start) => !post.booking_recurring || start.getTime() > at)
    .map((start) => ({ start, past: start.getTime() <= at }));
}

/** 送られてきた開始時刻が開催日のどれかなら、その日時を返す。 */
export function matchEventOccurrence(
  post: EventRecurrenceSource,
  start: Date,
): Date | null {
  if (Number.isNaN(start.getTime())) return null;
  const target = start.getTime();
  return (
    listEventOccurrences(post).find(
      (occurrence) => Math.abs(occurrence.getTime() - target) < 60_000,
    ) || null
  );
}
