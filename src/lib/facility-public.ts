import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_BOOKING_HORIZON_DAYS,
  DEFAULT_CUTOFF_MINUTES,
  tokyoDateKey,
} from "@/lib/booking/window";
import { tokyoHmFromDate, tokyoWallDate } from "@/lib/booking/slots";
import { DEFAULT_FACILITY, type FacilitySettings } from "@/types/database";

export const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

export type PublicFacility = Pick<
  FacilitySettings,
  | "name"
  | "tagline"
  | "open_time"
  | "close_time"
  | "slot_duration_minutes"
  | "cleaning_buffer_minutes"
  | "base_price_yen"
  | "base_guests"
  | "extra_guest_price_yen"
  | "timezone"
  | "booking_horizon_days"
  | "cutoff_minutes"
  | "instagram_url"
>;

export const DEFAULT_PUBLIC_FACILITY: PublicFacility = {
  name: DEFAULT_FACILITY.name,
  tagline: DEFAULT_FACILITY.tagline,
  open_time: DEFAULT_FACILITY.open_time,
  close_time: DEFAULT_FACILITY.close_time,
  slot_duration_minutes: DEFAULT_FACILITY.slot_duration_minutes,
  cleaning_buffer_minutes: DEFAULT_FACILITY.cleaning_buffer_minutes,
  base_price_yen: DEFAULT_FACILITY.base_price_yen,
  base_guests: DEFAULT_FACILITY.base_guests,
  extra_guest_price_yen: DEFAULT_FACILITY.extra_guest_price_yen,
  timezone: DEFAULT_FACILITY.timezone,
  booking_horizon_days: DEFAULT_BOOKING_HORIZON_DAYS,
  cutoff_minutes: DEFAULT_CUTOFF_MINUTES,
  instagram_url: null,
};

function mapPublic(row: Record<string, unknown>): PublicFacility {
  return {
    name: (row.name as string) || DEFAULT_FACILITY.name,
    tagline: (row.tagline as string | null) ?? null,
    open_time: String(row.open_time || DEFAULT_FACILITY.open_time).slice(0, 5),
    close_time: String(row.close_time || DEFAULT_FACILITY.close_time).slice(0, 5),
    slot_duration_minutes:
      Number(row.slot_duration_minutes) || DEFAULT_FACILITY.slot_duration_minutes,
    cleaning_buffer_minutes:
      Number(row.cleaning_buffer_minutes) ||
      DEFAULT_FACILITY.cleaning_buffer_minutes,
    base_price_yen:
      Number(row.base_price_yen) || DEFAULT_FACILITY.base_price_yen,
    base_guests: Number(row.base_guests) || DEFAULT_FACILITY.base_guests,
    extra_guest_price_yen:
      Number(row.extra_guest_price_yen) || DEFAULT_FACILITY.extra_guest_price_yen,
    timezone: (row.timezone as string) || DEFAULT_FACILITY.timezone,
    booking_horizon_days:
      Number(row.booking_horizon_days) || DEFAULT_BOOKING_HORIZON_DAYS,
    cutoff_minutes: Number(row.cutoff_minutes) || DEFAULT_CUTOFF_MINUTES,
    instagram_url: (row.instagram_url as string | null) || null,
  };
}

const SELECT_FULL =
  "name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, timezone, booking_horizon_days, cutoff_minutes, instagram_url";

const SELECT_BASE =
  "name, tagline, open_time, close_time, slot_duration_minutes, cleaning_buffer_minutes, base_price_yen, base_guests, extra_guest_price_yen, timezone";

export async function fetchPublicFacility(
  client: SupabaseClient,
): Promise<PublicFacility> {
  let { data, error } = await client
    .from("facility_settings")
    .select(SELECT_FULL)
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (
    error &&
    (error.message.includes("booking_horizon") ||
      error.message.includes("cutoff_minutes") ||
      error.message.includes("instagram_url"))
  ) {
    const fb = await client
      .from("facility_settings")
      .select(SELECT_BASE)
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = fb.data
      ? {
          ...fb.data,
          booking_horizon_days: DEFAULT_BOOKING_HORIZON_DAYS,
          cutoff_minutes: DEFAULT_CUTOFF_MINUTES,
          instagram_url: null,
        }
      : null;
    error = fb.error;
  }

  if (error || !data) return { ...DEFAULT_PUBLIC_FACILITY };
  return mapPublic(data as Record<string, unknown>);
}

export type SlotMasterRow = {
  id: string;
  slot_date: string;
  start_at: string | null;
  start_hm: string | null;
  is_published: boolean;
};

export function isDayMaster(m: Pick<SlotMasterRow, "start_at" | "start_hm">) {
  return m.start_at == null && !m.start_hm;
}

/** Match a time-slot master to a generated slot (Tokyo HM + legacy UTC-wall). */
export function masterMatchesSlot(
  master: SlotMasterRow,
  dayKey: string,
  startIso: string,
  startHm?: string,
): boolean {
  if (master.slot_date !== dayKey) return false;
  if (isDayMaster(master)) return false;

  const hm = startHm ?? tokyoHmFromDate(new Date(startIso));
  if (master.start_hm && master.start_hm === hm) return true;

  if (!master.start_at) return false;

  const startMs = new Date(startIso).getTime();
  const abs = new Date(master.start_at);

  // Correctly stored: instant's Tokyo calendar day matches slot_date
  if (
    tokyoDateKey(abs) === master.slot_date &&
    Math.abs(abs.getTime() - startMs) < 60_000
  ) {
    return true;
  }

  // Legacy: UTC wall digits were meant as Tokyo wall on slot_date
  const utcHm = `${String(abs.getUTCHours()).padStart(2, "0")}:${String(abs.getUTCMinutes()).padStart(2, "0")}`;
  const legacy = tokyoWallDate(master.slot_date, utcHm);
  return Math.abs(legacy.getTime() - startMs) < 60_000;
}

/** A slot is published unless an explicit day or slot row says otherwise. */
export function isSlotPublished(
  dayKey: string,
  startIso: string,
  masters: SlotMasterRow[],
  startHm?: string,
): boolean {
  const dayRow = masters.find(
    (m) => m.slot_date === dayKey && isDayMaster(m),
  );
  if (dayRow && !dayRow.is_published) return false;

  const slotRow = masters.find((m) =>
    masterMatchesSlot(m, dayKey, startIso, startHm),
  );
  if (slotRow && !slotRow.is_published) return false;
  return true;
}

export async function fetchSlotMasters(
  client: SupabaseClient,
  fromDate: string,
  toDate: string,
): Promise<SlotMasterRow[]> {
  let { data, error } = await client
    .from("slot_masters")
    .select("id, slot_date, start_at, start_hm, is_published")
    .gte("slot_date", fromDate)
    .lte("slot_date", toDate);

  if (error && error.message.includes("start_hm")) {
    const fb = await client
      .from("slot_masters")
      .select("id, slot_date, start_at, is_published")
      .gte("slot_date", fromDate)
      .lte("slot_date", toDate);
    data = (fb.data || []).map((r) => ({ ...r, start_hm: null }));
    error = fb.error;
  }

  if (error) {
    if (error.message.includes("slot_masters")) return [];
    return [];
  }

  return (data || []).map((r) => ({
    id: r.id as string,
    slot_date: String(r.slot_date).slice(0, 10),
    start_at: (r.start_at as string | null) ?? null,
    start_hm: (r.start_hm as string | null) ?? null,
    is_published: Boolean(r.is_published),
  }));
}
