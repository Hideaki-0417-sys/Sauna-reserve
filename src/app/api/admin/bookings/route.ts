import { addMinutes } from "date-fns";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
  mapDbStatus,
  type BookingListItem,
  type EventListGroup,
} from "@/lib/booking/shared";
import { recurrenceSummary } from "@/lib/booking/event-recurrence";
import { writeSystemLog } from "@/lib/system-log";
import { sendMailQuietly } from "@/lib/mail/send";
import { sendBookingCalendarInvite } from "@/lib/calendar/invite";
import {
  cancelledBookingMail,
  confirmedBookingMail,
  type BookingMailInfo,
} from "@/lib/mail/templates";
import { DEFAULT_FACILITY, type BookingStatus } from "@/types/database";

type BookingRow = {
  id: string;
  start_at: string;
  end_at: string;
  guest_count: number;
  customer_name: string;
  status: BookingStatus;
  total_amount_yen: number;
  aroma_name: string | null;
  swim_type: string | null;
  visited: boolean | null;
  aroma_checked: boolean | null;
  swim_checked: boolean | null;
  notes: string | null;
  user_id: string | null;
  hold_expires_at: string | null;
  hold_kind?: string | null;
  post_id?: string | null;
  booking_number?: string | null;
  customer_email?: string | null;
};

function toItem(r: BookingRow): BookingListItem {
  const swim = r.swim_type === "bring" ? "bring" : "rental";
  const isEvent =
    Boolean(r.post_id) || r.aroma_name === "イベント";
  return {
    id: r.id,
    bookingNumber: r.booking_number || null,
    date: formatBookingDateKey(r.start_at),
    time: formatBookingTimeLabel(r.start_at, r.end_at),
    name: r.customer_name,
    guests: r.guest_count,
    aroma: r.aroma_name || "—",
    swim,
    total: r.total_amount_yen,
    status: mapDbStatus(r.status, r.hold_expires_at, r.hold_kind),
    visited: Boolean(r.visited),
    aromaChecked: Boolean(r.aroma_checked),
    swimChecked: Boolean(r.swim_checked),
    memo: r.notes || "",
    startAt: r.start_at,
    endAt: r.end_at,
    userId: r.user_id,
    postId: r.post_id || null,
    kind: isEvent ? "event" : "sauna",
  };
}

async function requireStaff() {
  const supabase = await createClient();
  if (!supabase) return { error: "未設定", status: 503 as const };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です。", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role;
  if (
    role !== "system_admin" &&
    role !== "facility_manager" &&
    role !== "system_user"
  ) {
    return { error: "権限がありません。", status: 403 as const };
  }

  return { user, role };
}

const BOOKING_SELECT_KIND =
  "id, booking_number, start_at, end_at, guest_count, customer_name, customer_email, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at, hold_kind, post_id";

const BOOKING_SELECT_NO_NUMBER =
  "id, start_at, end_at, guest_count, customer_name, customer_email, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at, hold_kind, post_id";

const BOOKING_SELECT =
  "id, start_at, end_at, guest_count, customer_name, customer_email, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at, post_id";

const BOOKING_SELECT_FALLBACK =
  "id, start_at, end_at, guest_count, customer_name, customer_email, status, total_amount_yen, aroma_name, swim_type, visited, aroma_checked, swim_checked, notes, user_id, hold_expires_at";

function toMailInfo(r: BookingRow): BookingMailInfo {
  return {
    bookingNumber: r.booking_number || null,
    customerName: r.customer_name,
    customerEmail: r.customer_email || "",
    dayLabel: formatBookingDateKey(r.start_at),
    timeLabel: formatBookingTimeLabel(r.start_at, r.end_at),
    guests: r.guest_count,
    totalYen: r.total_amount_yen,
    isEvent: Boolean(r.post_id),
  };
}

export async function GET() {
  const auth = await requireStaff();
  if ("error" in auth && auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const todayJst = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const fromIso = new Date(`${todayJst}T00:00:00+09:00`).toISOString();

  let { data, error } = await admin
    .from("bookings")
    .select(BOOKING_SELECT_KIND)
    .gte("start_at", fromIso)
    .order("start_at", { ascending: true });

  if (error && error.message.includes("booking_number")) {
    const noNum = await admin
      .from("bookings")
      .select(BOOKING_SELECT_NO_NUMBER)
      .gte("start_at", fromIso)
      .order("start_at", { ascending: true });
    data = (noNum.data || []).map((row) => ({
      ...row,
      booking_number: null,
    }));
    error = noNum.error;
  }

  if (error && error.message.includes("hold_kind")) {
    const mid = await admin
      .from("bookings")
      .select(BOOKING_SELECT)
      .gte("start_at", fromIso)
      .order("start_at", { ascending: true });
    data = (mid.data || []).map((row) => ({
      ...row,
      hold_kind: null,
      booking_number: null,
    }));
    error = mid.error;
  }

  if (error && error.message.includes("post_id")) {
    const fb = await admin
      .from("bookings")
      .select(BOOKING_SELECT_FALLBACK)
      .gte("start_at", fromIso)
      .order("start_at", { ascending: true });
    data = (fb.data || []).map((r) => ({
      ...r,
      post_id: null,
      hold_kind: null,
      booking_number: null,
    }));
    error = fb.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const all = ((data || []) as BookingRow[]).map(toItem);
  const saunaBookings = all.filter((b) => b.kind !== "event");
  const eventBookings = all.filter((b) => b.kind === "event");

  // 予約導線付き投稿 = イベント親レコード
  let posts: {
    id: string;
    slug: string;
    title: string;
    booking_start_at: string | null;
    booking_guests: number | null;
    booking_price_yen: number | null;
    booking_note: string | null;
    is_published: boolean;
    booking_recurring: boolean;
    booking_recurrence_until: string | null;
    booking_recurrence_count: number | null;
  }[] = [];

  const postsRes = await admin
    .from("posts")
    .select(
      "id, slug, title, booking_start_at, booking_guests, booking_price_yen, booking_note, is_published, booking_enabled, booking_recurring, booking_recurrence_until, booking_recurrence_count",
    )
    .eq("booking_enabled", true)
    .order("booking_start_at", { ascending: true, nullsFirst: false });

  const postsFallback =
    postsRes.error &&
    (postsRes.error.message.includes("booking_recurring") ||
      postsRes.error.message.includes("booking_recurrence"))
      ? await admin
          .from("posts")
          .select(
            "id, slug, title, booking_start_at, booking_guests, booking_price_yen, booking_note, is_published, booking_enabled",
          )
          .eq("booking_enabled", true)
          .order("booking_start_at", { ascending: true, nullsFirst: false })
      : null;

  const postsData = postsFallback?.data || postsRes.data;
  const postsError = postsFallback ? postsFallback.error : postsRes.error;

  if (!postsError && postsData) {
    posts = postsData.map((p) => ({
      id: p.id as string,
      slug: p.slug as string,
      title: p.title as string,
      booking_start_at: (p.booking_start_at as string) || null,
      booking_guests: (p.booking_guests as number) || 2,
      booking_price_yen:
        (p.booking_price_yen as number) ?? DEFAULT_FACILITY.base_price_yen,
      booking_note: (p.booking_note as string) || null,
      is_published: Boolean(p.is_published),
      booking_recurring: Boolean(
        (p as { booking_recurring?: boolean }).booking_recurring,
      ),
      booking_recurrence_until:
        ((p as { booking_recurrence_until?: string | null })
          .booking_recurrence_until as string | null) || null,
      booking_recurrence_count:
        ((p as { booking_recurrence_count?: number | null })
          .booking_recurrence_count as number | null) ?? null,
    }));
  } else if (postsError?.message.includes("booking_")) {
    posts = [];
  }

  const byPost = new Map<string, BookingListItem[]>();
  for (const b of eventBookings) {
    const key = b.postId || "__orphan__";
    const list = byPost.get(key) || [];
    list.push(b);
    byPost.set(key, list);
  }

  const events: EventListGroup[] = posts.map((p) => {
    const startAt = p.booking_start_at;
    const endAt = startAt
      ? addMinutes(
          new Date(startAt),
          DEFAULT_FACILITY.slot_duration_minutes,
        ).toISOString()
      : null;
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      date: startAt ? formatBookingDateKey(startAt) : "",
      time:
        startAt && endAt ? formatBookingTimeLabel(startAt, endAt) : "日時未設定",
      startAt,
      guests: p.booking_guests || 2,
      priceYen: p.booking_price_yen || DEFAULT_FACILITY.base_price_yen,
      note: p.booking_note || "",
      isPublished: p.is_published,
      recurrenceLabel: recurrenceSummary(p),
      bookings: byPost.get(p.id) || [],
    };
  });

  // post_id が無いイベント予約もグループ化
  const orphans = byPost.get("__orphan__") || [];
  if (orphans.length > 0) {
    events.push({
      id: "__orphan__",
      slug: "",
      title: "（紐付けなしのイベント予約）",
      date: orphans[0]?.date || "",
      time: orphans[0]?.time || "",
      startAt: orphans[0]?.startAt || null,
      guests: 0,
      priceYen: orphans[0]?.total || 0,
      note: "",
      isPublished: true,
      bookings: orphans,
    });
  }

  return NextResponse.json({ bookings: saunaBookings, events });
}

export async function PATCH(request: Request) {
  const auth = await requireStaff();
  if ("error" in auth && auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    id?: string;
    visited?: boolean;
    aromaChecked?: boolean;
    swimChecked?: boolean;
    memo?: string;
    action?: "cancel" | "confirmPayment";
    status?: "cancelled";
  };

  if (!body.id) {
    return NextResponse.json({ error: "id が必要です。" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  if (body.action === "confirmPayment") {
    let current = await admin
      .from("bookings")
      .select(BOOKING_SELECT_KIND)
      .eq("id", body.id)
      .maybeSingle();
    if (
      current.error &&
      (current.error.message.includes("booking_number") ||
        current.error.message.includes("hold_kind") ||
        current.error.message.includes("post_id"))
    ) {
      current = await admin
        .from("bookings")
        .select(BOOKING_SELECT_FALLBACK)
        .eq("id", body.id)
        .maybeSingle();
    }
    if (current.error || !current.data) {
      return NextResponse.json({ error: "予約が見つかりません。" }, { status: 404 });
    }
    if (current.data.status !== "pending_payment") {
      return NextResponse.json(
        { error: "仮予約ではないため、決済確認できません。" },
        { status: 400 },
      );
    }
    if (
      !current.data.hold_expires_at ||
      new Date(current.data.hold_expires_at).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "仮予約の期限が切れています。" },
        { status: 400 },
      );
    }

    const confirmPatch: Record<string, unknown> = {
      status: "confirmed",
      hold_expires_at: null,
      hold_kind: null,
      updated_at: new Date().toISOString(),
    };
    let confirmed = await admin
      .from("bookings")
      .update(confirmPatch)
      .eq("id", body.id)
      .select(BOOKING_SELECT_KIND)
      .single();
    if (
      confirmed.error &&
      (confirmed.error.message.includes("booking_number") ||
        confirmed.error.message.includes("hold_kind"))
    ) {
      delete confirmPatch.hold_kind;
      confirmed = await admin
        .from("bookings")
        .update(confirmPatch)
        .eq("id", body.id)
        .select(BOOKING_SELECT_FALLBACK)
        .single();
    }
    if (confirmed.error || !confirmed.data) {
      return NextResponse.json(
        { error: confirmed.error?.message || "確定に失敗しました。" },
        { status: 500 },
      );
    }
    await writeSystemLog({
      actorId: auth.user?.id || null,
      category: "bookings",
      message: `決済を確認し、本予約にしました（${current.data.customer_name}）`,
      meta: { bookingId: body.id },
    });
    sendMailQuietly(
      confirmedBookingMail(toMailInfo(confirmed.data as BookingRow)),
    );
    {
      const row = confirmed.data as BookingRow;
      sendBookingCalendarInvite({
        bookingId: row.id,
        bookingNumber: row.booking_number || null,
        customerName: row.customer_name,
        guests: row.guest_count,
        totalYen: row.total_amount_yen,
        startAt: row.start_at,
        endAt: row.end_at,
      });
    }
    return NextResponse.json({
      booking: toItem({
        ...(confirmed.data as BookingRow),
        post_id: (confirmed.data as BookingRow).post_id ?? null,
        hold_kind: null,
      }),
    });
  }

  const wantCancel =
    body.action === "cancel" || body.status === "cancelled";

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (wantCancel) {
    patch.status = "cancelled";
    patch.hold_expires_at = null;
  } else {
    if (typeof body.visited === "boolean") patch.visited = body.visited;
    if (typeof body.aromaChecked === "boolean") {
      patch.aroma_checked = body.aromaChecked;
    }
    if (typeof body.swimChecked === "boolean") {
      patch.swim_checked = body.swimChecked;
    }
    if (typeof body.memo === "string") patch.notes = body.memo;
  }

  const { data, error } = await admin
    .from("bookings")
    .update(patch)
    .eq("id", body.id)
    .select(BOOKING_SELECT_FALLBACK)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (wantCancel) {
    sendMailQuietly(
      cancelledBookingMail({
        ...toMailInfo(data as BookingRow),
        reason: "store",
      }),
    );
    {
      const row = data as BookingRow;
      sendBookingCalendarInvite({
        bookingId: row.id,
        bookingNumber: row.booking_number || null,
        customerName: row.customer_name,
        guests: row.guest_count,
        totalYen: row.total_amount_yen,
        startAt: row.start_at,
        endAt: row.end_at,
        cancelled: true,
      });
    }
    await writeSystemLog({
      actorId: auth.user?.id || null,
      category: "bookings",
      message: `予約をキャンセルしました（${(data as BookingRow).customer_name}）`,
      meta: { bookingId: body.id },
    });
  }

  return NextResponse.json({
    booking: toItem({ ...(data as BookingRow), post_id: null }),
  });
}
