export type ReservationStatus = "held" | "confirmed" | "cancelled";

export type DemoReservation = {
  id: string;
  userId: string;
  day: string;
  slot: string;
  guests: number;
  aroma: string;
  swim: string;
  total: number;
  extra: number;
  status: ReservationStatus;
  createdAt: string;
  /** hold expires at ISO; only for status=held */
  holdExpiresAt?: string;
  cancelledAt?: string;
};

const KEY = "macachette_demo_reservations";
export const HOLD_MINUTES = 10;

function readAll(): DemoReservation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DemoReservation[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: DemoReservation[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("macachette-reservations"));
}

function withoutExpired(items: DemoReservation[], now = Date.now()) {
  return items.filter((r) => {
    if (r.status !== "held") return true;
    if (!r.holdExpiresAt) return false;
    return new Date(r.holdExpiresAt).getTime() > now;
  });
}

/** Drop expired holds. Only writes when something changed. */
export function pruneExpiredHolds() {
  const current = readAll();
  const next = withoutExpired(current);
  if (next.length !== current.length) {
    writeAll(next);
  }
  return next;
}

export function listReservationsForUser(userId: string) {
  return pruneExpiredHolds()
    .filter((r) => r.userId === userId)
    .sort((a, b) => {
      const dayCmp = a.day.localeCompare(b.day);
      if (dayCmp !== 0) return dayCmp;
      const slotCmp = a.slot.localeCompare(b.slot);
      if (slotCmp !== 0) return slotCmp;
      return a.createdAt.localeCompare(b.createdAt);
    });
}

/** Read-only check — safe to call during render. */
export function isSlotBlocked(
  day: string,
  slot: string,
  exceptUserId?: string,
) {
  if (typeof window === "undefined") return false;
  const now = Date.now();
  return withoutExpired(readAll(), now).some((r) => {
    if (r.day !== day || r.slot !== slot) return false;
    if (r.status === "cancelled") return false;
    if (r.status === "confirmed") return true;
    if (r.status === "held") {
      if (exceptUserId && r.userId === exceptUserId) return false;
      return r.holdExpiresAt
        ? new Date(r.holdExpiresAt).getTime() > now
        : false;
    }
    return false;
  });
}

/** Soft-hold when entering confirm. Renews same user's hold for same slot. */
export function placeHold(input: {
  userId: string;
  day: string;
  slot: string;
  guests: number;
  aroma: string;
  swim: string;
  total: number;
  extra: number;
}): { ok: true; reservation: DemoReservation } | { ok: false; error: string } {
  pruneExpiredHolds();
  const all = readAll();

  const blocked = all.some((r) => {
    if (r.day !== input.day || r.slot !== input.slot) return false;
    if (r.status === "cancelled") return false;
    if (r.userId === input.userId) return false;
    if (r.status === "confirmed") return true;
    if (r.status === "held" && r.holdExpiresAt) {
      return new Date(r.holdExpiresAt).getTime() > Date.now();
    }
    return false;
  });

  if (blocked) {
    return {
      ok: false,
      error:
        "この枠は他のお客様が手続き中、または予約済みです。別の時間をお選びください。",
    };
  }

  const existingIdx = all.findIndex(
    (r) =>
      r.userId === input.userId &&
      r.day === input.day &&
      r.slot === input.slot &&
      r.status === "held",
  );

  const holdExpiresAt = new Date(
    Date.now() + HOLD_MINUTES * 60 * 1000,
  ).toISOString();

  if (existingIdx >= 0) {
    const updated: DemoReservation = {
      ...all[existingIdx],
      ...input,
      status: "held",
      holdExpiresAt,
    };
    all[existingIdx] = updated;
    writeAll(all);
    return { ok: true, reservation: updated };
  }

  const reservation: DemoReservation = {
    id: `rsv-${Date.now()}`,
    ...input,
    status: "held",
    createdAt: new Date().toISOString(),
    holdExpiresAt,
  };
  all.push(reservation);
  writeAll(all);
  return { ok: true, reservation };
}

export function confirmReservation(input: {
  userId: string;
  day: string;
  slot: string;
  guests: number;
  aroma: string;
  swim: string;
  total: number;
  extra: number;
}) {
  pruneExpiredHolds();
  const all = readAll();
  const idx = all.findIndex(
    (r) =>
      r.userId === input.userId &&
      r.day === input.day &&
      r.slot === input.slot &&
      (r.status === "held" || r.status === "confirmed"),
  );

  const base: DemoReservation =
    idx >= 0
      ? {
          ...all[idx],
          ...input,
          status: "confirmed",
          holdExpiresAt: undefined,
        }
      : {
          id: `rsv-${Date.now()}`,
          ...input,
          status: "confirmed",
          createdAt: new Date().toISOString(),
        };

  if (idx >= 0) all[idx] = base;
  else all.push(base);
  writeAll(all);
  return base;
}

export function cancelReservation(id: string, userId: string) {
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id && r.userId === userId);
  if (idx < 0) return { ok: false as const, error: "予約が見つかりません。" };
  if (all[idx].status === "cancelled") {
    return { ok: false as const, error: "すでにキャンセル済みです。" };
  }
  all[idx] = {
    ...all[idx],
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
    holdExpiresAt: undefined,
  };
  writeAll(all);
  return { ok: true as const, reservation: all[idx] };
}

export function releaseHold(userId: string, day: string, slot: string) {
  const current = readAll();
  const next = current.filter(
    (r) =>
      !(
        r.userId === userId &&
        r.day === day &&
        r.slot === slot &&
        r.status === "held"
      ),
  );
  if (next.length !== current.length) writeAll(next);
}
