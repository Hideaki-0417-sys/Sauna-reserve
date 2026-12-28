import { addMinutes } from "date-fns";
import { NextResponse } from "next/server";
import { findAirpayLink, parseAirpayAmountLinks } from "@/lib/booking/airpay-links";
import { fallbackBookingNumber } from "@/lib/booking/booking-number";
import { expireProvisionals } from "@/lib/booking/expire-provisionals";
import {
  clampHoldMinutes,
  clampPaymentMinutes,
  DEFAULT_PROVISIONAL_HOLD_MINUTES,
  DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
} from "@/lib/booking/provisional-settings";
import { calcServerPrice } from "@/lib/booking/server-pricing";
import {
  formatBookingDateKey,
  formatBookingTimeLabel,
} from "@/lib/booking/shared";
import { sendMailQuietly, storeMailAddress } from "@/lib/mail/send";
import { sendBookingCalendarInvite } from "@/lib/calendar/invite";
import {
  cancelledBookingMail,
  provisionalBookingMail,
  storeNewBookingMail,
  type BookingMailInfo,
} from "@/lib/mail/templates";
import { countEventBookedSeats } from "@/lib/booking/event-capacity";
import { matchEventOccurrence, isMissingRecurrenceColumn } from "@/lib/booking/event-recurrence";
import {
  formatBookingOpensMessage,
  isPastCutoff,
  isWithinBookingWindow,
  tokyoDateKey,
} from "@/lib/booking/window";
import { generateDaySlotsForDateKey, tokyoHmFromDate } from "@/lib/booking/slots";
import { fetchEventBlocks } from "@/lib/booking/event-blocks";
import {
  FACILITY_ID,
  fetchPublicFacility,
  fetchSlotMasters,
  isSlotPublished,
} from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_FACILITY } from "@/types/database";

type PaySettings = {
  holdMinutes: number;
  paymentMinutes: number;
  links: ReturnType<typeof parseAirpayAmountLinks>["links"];
  /** airpay列自体が未作成（旧migration未適用）。 */
  missingAirpayColumns: boolean;
};

/** 期限（分）とAirペイリンクを施設設定から読む。列が無い環境では初期値。 */
async function loadPaySettings(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
): Promise<PaySettings> {
  const full = await admin
    .from("facility_settings")
    .select(
      "airpay_payment_links, provisional_hold_minutes, provisional_payment_minutes",
    )
    .eq("id", FACILITY_ID)
    .maybeSingle();
  if (!full.error && full.data) {
    return {
      holdMinutes: clampHoldMinutes(full.data.provisional_hold_minutes),
      paymentMinutes: clampPaymentMinutes(
        full.data.provisional_payment_minutes,
      ),
      links: parseAirpayAmountLinks(full.data.airpay_payment_links).links,
      missingAirpayColumns: false,
    };
  }
  if (
    full.error &&
    (full.error.message.includes("provisional_hold_minutes") ||
      full.error.message.includes("provisional_payment_minutes"))
  ) {
    const fb = await admin
      .from("facility_settings")
      .select("airpay_payment_links")
      .eq("id", FACILITY_ID)
      .maybeSingle();
    if (!fb.error && fb.data) {
      return {
        holdMinutes: DEFAULT_PROVISIONAL_HOLD_MINUTES,
        paymentMinutes: DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
        links: parseAirpayAmountLinks(fb.data.airpay_payment_links).links,
        missingAirpayColumns: false,
      };
    }
  }
  return {
    holdMinutes: DEFAULT_PROVISIONAL_HOLD_MINUTES,
    paymentMinutes: DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
    links: [],
    missingAirpayColumns: true,
  };
}

type BookingWriteResult = {
  data: {
    id: string;
    hold_expires_at: string | null;
    booking_number?: string | null;
  } | null;
  error: { message: string } | null;
};

/** booking_number / post_id / hold_kind 列が無い環境でも書けるよう段階的に落とす。 */
async function writeBooking(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  mode: "insert" | "update",
  payload: Record<string, unknown>,
  id?: string,
): Promise<BookingWriteResult> {
  const body = { ...payload };
  let select = "id, hold_expires_at, booking_number";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const query =
      mode === "insert"
        ? admin.from("bookings").insert(body)
        : admin.from("bookings").update(body).eq("id", id as string);
    const { data, error } = await query.select(select).single();
    if (!error) {
      return {
        data: data as unknown as BookingWriteResult["data"],
        error: null,
      };
    }
    let stripped = false;
    for (const col of ["post_id", "hold_kind", "menu_amount_yen", "customer_phone"] as const) {
      if (error.message.includes(col) && col in body) {
        delete body[col];
        stripped = true;
      }
    }
    if (error.message.includes("booking_number") && select.includes("booking_number")) {
      select = "id, hold_expires_at";
      stripped = true;
    }
    if (!stripped) return { data: null, error };
  }
  return { data: null, error: { message: "予約の保存に失敗しました。" } };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const body = (await request.json()) as {
    startIso?: string;
    guests?: number;
    aroma?: string;
    swim?: string;
    total?: number;
    extra?: number;
    action?: "hold" | "confirm" | "cancel" | "provisional";
    bookingId?: string;
    postId?: string;
    eventSlug?: string;
    optionIds?: string[];
    menuItems?: { id: string; quantity: number }[];
    guestName?: string;
    guestEmail?: string;
    guestPhone?: string;
  };

  // キャンセルは従来通りログイン必須。hold/provisional はゲスト可。
  if (body.action === "cancel" && !user) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data: profile } = user
    ? await admin
        .from("profiles")
        .select("display_name, email")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  const guestName = (body.guestName || "").trim();
  const guestEmail = (body.guestEmail || "").trim().toLowerCase();
  const guestPhone = (body.guestPhone || "").trim();

  const name = user
    ? profile?.display_name ||
      (typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : user.email?.split("@")[0]) ||
      "会員"
    : guestName;
  const email = user ? profile?.email || user.email || "" : guestEmail;
  const phone = user ? "" : guestPhone;

  if (!user && body.action !== "cancel") {
    if (!guestName) {
      return NextResponse.json(
        { error: "お名前を入力してください。" },
        { status: 400 },
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
      return NextResponse.json(
        { error: "メールアドレスの形式が正しくありません。" },
        { status: 400 },
      );
    }
    if (!guestPhone) {
      return NextResponse.json(
        { error: "電話番号を入力してください。" },
        { status: 400 },
      );
    }
  }

  if (body.action === "cancel" && body.bookingId) {
    let beforeRes = await admin
      .from("bookings")
      .select(
        "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, booking_number, post_id, status",
      )
      .eq("id", body.bookingId)
      .eq("user_id", user!.id)
      .maybeSingle();
    if (
      beforeRes.error &&
      (beforeRes.error.message.includes("booking_number") ||
        beforeRes.error.message.includes("post_id"))
    ) {
      beforeRes = await admin
        .from("bookings")
        .select(
          "id, start_at, end_at, guest_count, customer_name, customer_email, total_amount_yen, status",
        )
        .eq("id", body.bookingId)
        .eq("user_id", user!.id)
        .maybeSingle();
    }
    const before = beforeRes.data as
      | (Record<string, unknown> & { status?: string })
      | null;
    const { data, error } = await admin
      .from("bookings")
      .update({
        status: "cancelled",
        hold_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.bookingId)
      .eq("user_id", user!.id)
      .select("id, status")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "予約が見つかりません。" }, { status: 404 });
    }
    if (before && before.status !== "cancelled") {
      sendMailQuietly(
        cancelledBookingMail({
          bookingNumber: (before.booking_number as string) || null,
          customerName: (before.customer_name as string) || name,
          customerEmail: (before.customer_email as string) || email,
          dayLabel: formatBookingDateKey(before.start_at as string),
          timeLabel: formatBookingTimeLabel(
            before.start_at as string,
            before.end_at as string,
          ),
          guests: Number(before.guest_count) || 1,
          totalYen: Number(before.total_amount_yen) || 0,
          isEvent: Boolean(before.post_id),
          reason: "customer",
        }),
      );
      if (before.status === "confirmed") {
        sendBookingCalendarInvite({
          bookingId: body.bookingId,
          bookingNumber: (before.booking_number as string) || null,
          customerName: (before.customer_name as string) || name,
          guests: Number(before.guest_count) || 1,
          totalYen: Number(before.total_amount_yen) || 0,
          startAt: before.start_at as string,
          endAt: before.end_at as string,
          cancelled: true,
        });
      }
    }
    return NextResponse.json({ ok: true, booking: data });
  }

  if (!body.startIso || !body.guests) {
    return NextResponse.json({ error: "予約内容が不足しています。" }, { status: 400 });
  }

  const aroma = (body.aroma || "").trim() || "イベント";
  const swimRaw = (body.swim || "").trim() || "bring";
  const start = new Date(body.startIso);
  if (Number.isNaN(start.getTime())) {
    return NextResponse.json({ error: "日時が不正です。" }, { status: 400 });
  }

  let postId = (body.postId || "").trim() || null;
  if (!postId && body.eventSlug) {
    const { data: post } = await admin
      .from("posts")
      .select("id")
      .eq("slug", body.eventSlug)
      .maybeSingle();
    postId = (post?.id as string) || null;
  }

  const guests = Math.max(1, Math.floor(Number(body.guests) || 1));
  const isEvent = Boolean(postId);
  const facility = await fetchPublicFacility(admin);
  const horizon =
    facility.booking_horizon_days ?? DEFAULT_FACILITY.booking_horizon_days ?? 14;
  const cutoff =
    facility.cutoff_minutes ?? DEFAULT_FACILITY.cutoff_minutes ?? 15;

  let eventPriceYen: number | null = null;
  let eventTitle: string | null = null;
  if (isEvent && postId) {
    const eventSelect =
      "title, booking_enabled, booking_start_at, booking_guests, booking_price_yen, booking_recurring, booking_recurrence_until, booking_recurrence_count";
    let postRes = await admin.from("posts").select(eventSelect).eq("id", postId).maybeSingle();
    if (postRes.error && isMissingRecurrenceColumn(postRes.error.message)) {
      postRes = await admin
        .from("posts")
        .select("title, booking_enabled, booking_start_at, booking_guests, booking_price_yen")
        .eq("id", postId)
        .maybeSingle();
    }
    if (postRes.error || !postRes.data) {
      return NextResponse.json(
        { error: "イベントが見つかりません。" },
        { status: 404 },
      );
    }
    const post = postRes.data;
    eventPriceYen =
      (post as { booking_price_yen?: number | null }).booking_price_yen ??
      null;
    eventTitle = (post as { title?: string }).title || null;
    if (!post.booking_enabled || !post.booking_start_at) {
      return NextResponse.json(
        { error: "このイベントは予約を受け付けていません。" },
        { status: 400 },
      );
    }
    const occurrence = matchEventOccurrence(post, start);
    if (!occurrence) {
      return NextResponse.json(
        { error: "この日時は開催日に含まれていません。" },
        { status: 400 },
      );
    }
    if (occurrence.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "この開催は終了しています。" },
        { status: 400 },
      );
    }
    const capacity = Math.max(1, Number(post.booking_guests) || 4);
    const booked = await countEventBookedSeats(postId, user?.id, occurrence, user ? undefined : email);
    if (booked + guests > capacity) {
      return NextResponse.json(
        {
          error: `定員オーバーです（定員${capacity}名・残り${Math.max(0, capacity - booked)}名）。`,
        },
        { status: 409 },
      );
    }
  } else {
    // 通常サウナ枠: 予約受付期間・締切・公開状態
    if (!isWithinBookingWindow(start, new Date(), horizon)) {
      if (tokyoDateKey(start) < tokyoDateKey(new Date())) {
        return NextResponse.json(
          { error: "過去の日時は予約できません。" },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: formatBookingOpensMessage(start, horizon) },
        { status: 400 },
      );
    }
    if (isPastCutoff(start, cutoff)) {
      return NextResponse.json(
        {
          error: `開始の${cutoff}分前を過ぎているため、この枠は予約できません。`,
        },
        { status: 400 },
      );
    }
    const dayKey = tokyoDateKey(start);
    // 深夜開始は前日の営業枠に含まれるため、前日分も候補にする
    const prevDayKey = tokyoDateKey(new Date(start.getTime() - 24 * 60 * 60_000));
    const masters = await fetchSlotMasters(admin, prevDayKey, dayKey);
    const offered = [
      ...generateDaySlotsForDateKey(prevDayKey, facility, [], 1),
      ...generateDaySlotsForDateKey(dayKey, facility, [], 1),
    ];
    const offeredMatch = offered.find(
      (slot) => Math.abs(slot.start.getTime() - start.getTime()) < 60_000,
    );
    if (!offeredMatch) {
      return NextResponse.json(
        { error: "この開始時刻は選べません。営業時間内の空き時刻から選んでください。" },
        { status: 400 },
      );
    }
    const businessDayKey = tokyoDateKey(
      new Date(offeredMatch.start.getTime()),
    ) === dayKey && offeredMatch.startHm >= facility.open_time.slice(0, 5)
      ? dayKey
      : prevDayKey;
    if (!isSlotPublished(businessDayKey, start.toISOString(), masters, tokyoHmFromDate(start))) {
      return NextResponse.json(
        { error: "この枠は現在受付を停止しています。" },
        { status: 409 },
      );
    }
    // イベント開催時間は通常予約を受け付けない
    const sessionMin =
      facility.slot_duration_minutes || DEFAULT_FACILITY.slot_duration_minutes;
    const bufferMin =
      facility.cleaning_buffer_minutes || DEFAULT_FACILITY.cleaning_buffer_minutes;
    const wantUntil = new Date(start.getTime() + (sessionMin + bufferMin) * 60_000);
    const blocks = await fetchEventBlocks(admin, start, wantUntil);
    if (blocks.length > 0) {
      return NextResponse.json(
        { error: `この時間はイベント（${blocks[0].title}）のため、通常予約は受け付けていません。` },
        { status: 409 },
      );
    }
  }

  const session =
    facility.slot_duration_minutes || DEFAULT_FACILITY.slot_duration_minutes;
  const buffer =
    facility.cleaning_buffer_minutes || DEFAULT_FACILITY.cleaning_buffer_minutes;
  const end = addMinutes(start, session);
  const occupiedUntil = addMinutes(start, session + buffer);
  const swimType = swimRaw === "bring" ? "bring" : "rental";
  // 金額はクライアント送信値を信用せず、サーバー側で再計算する。
  const price = await calcServerPrice(admin, facility, {
    guests,
    isEvent,
    eventPriceYen,
    aromaName: aroma,
    swim: swimRaw,
    optionIds: body.optionIds,
    menuItems: body.menuItems,
  });
  const total = price.total;
  const paySettings = await loadPaySettings(admin);

  // 期限切れの仮押さえ・仮予約を掃除（仮予約には解除メールも送る）
  await expireProvisionals(admin).catch((err) => {
    console.error("[bookings] expire failed", err);
  });

  let { data: conflictsRaw, error: conflictErr } = await admin
    .from("bookings")
    .select("id, user_id, customer_email, status, hold_expires_at, post_id, hold_kind")
    .not("status", "in", '("cancelled","refunded")')
    .lt("start_at", occupiedUntil.toISOString())
    .gt("occupied_until", start.toISOString());

  if (conflictErr?.message.includes("hold_kind")) {
    const mid = await admin
      .from("bookings")
      .select("id, user_id, customer_email, status, hold_expires_at, post_id")
      .not("status", "in", '("cancelled","refunded")')
      .lt("start_at", occupiedUntil.toISOString())
      .gt("occupied_until", start.toISOString());
    conflictsRaw = (mid.data || []).map((row) => ({ ...row, hold_kind: null }));
    conflictErr = mid.error;
  }

  let conflicts = conflictsRaw;
  if (conflictErr?.message.includes("post_id")) {
    const fb = await admin
      .from("bookings")
      .select("id, user_id, customer_email, status, hold_expires_at")
      .not("status", "in", '("cancelled","refunded")')
      .lt("start_at", occupiedUntil.toISOString())
      .gt("occupied_until", start.toISOString());
    conflicts = (fb.data || []).map((r) => ({
      ...r,
      post_id: null,
      hold_kind: null,
    }));
  }

  const isOwnHold = (c: {
    user_id: string | null;
    customer_email?: string | null;
    status: string;
  }) =>
    c.status === "pending_payment" &&
    (user
      ? c.user_id === user.id
      : !c.user_id &&
        Boolean(email) &&
        (c.customer_email || "").toLowerCase() === email.toLowerCase());

  const now = Date.now();
  const activeConflicts = (conflicts || []).filter((c) => {
    if (isOwnHold(c)) return false;
    if (c.status === "pending_payment" && c.hold_expires_at) {
      return new Date(c.hold_expires_at).getTime() > now;
    }
    return true;
  });

  // イベント同士は同枠OK。サウナ独占・別イベントとは衝突。
  const blocking = isEvent
    ? activeConflicts.filter((c) => (c.post_id as string | null) !== postId)
    : activeConflicts;

  const amounts = {
    base_amount_yen: price.baseAmount,
    options_amount_yen: price.optionsAmount,
    menu_amount_yen: price.menuAmount,
    total_amount_yen: total,
  };

  if (body.action === "hold") {
    if (blocking.some((c) => !isOwnHold(c))) {
      return NextResponse.json(
        {
          error: isEvent
            ? "この時間帯はサウナ予約と重なっています。"
            : "この枠は他のお客様が手続き中、または予約済みです。別の時間をお選びください。",
        },
        { status: 409 },
      );
    }

    const holdExpiresAt = new Date(
      Date.now() + paySettings.holdMinutes * 60 * 1000,
    ).toISOString();

    const existingHold = (conflicts || []).find((c) => isOwnHold(c));

    if (existingHold) {
      const updatePayload: Record<string, unknown> = {
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        occupied_until: occupiedUntil.toISOString(),
        guest_count: guests,
        customer_name: name,
        customer_email: email,
        customer_phone: phone || null,
        aroma_name: aroma,
        swim_type: swimType,
        ...amounts,
        hold_expires_at: holdExpiresAt,
        hold_kind: "checkout",
        updated_at: new Date().toISOString(),
      };
      if (postId) updatePayload.post_id = postId;

      const { data, error } = await writeBooking(
        admin,
        "update",
        updatePayload,
        existingHold.id as string,
      );
      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "仮押さえに失敗しました。" },
          { status: 500 },
        );
      }
      return NextResponse.json({
        ok: true,
        bookingId: data.id,
        bookingNumber: data.booking_number || fallbackBookingNumber(),
        holdExpiresAt: data.hold_expires_at,
        holdMinutes: paySettings.holdMinutes,
        total,
      });
    }

    if (blocking.length > 0) {
      return NextResponse.json(
        {
          error: isEvent
            ? "この時間帯はサウナ予約と重なっています。"
            : "この枠は他のお客様が手続き中、または予約済みです。別の時間をお選びください。",
        },
        { status: 409 },
      );
    }

    const insertPayload: Record<string, unknown> = {
      user_id: user?.id ?? null,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      occupied_until: occupiedUntil.toISOString(),
      guest_count: guests,
      customer_name: name,
      customer_email: email,
      customer_phone: phone || null,
      status: "pending_payment",
      aroma_name: aroma,
      swim_type: swimType,
      ...amounts,
      hold_expires_at: holdExpiresAt,
      hold_kind: "checkout",
    };
    if (postId) insertPayload.post_id = postId;

    const { data, error } = await writeBooking(admin, "insert", insertPayload);
    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "仮押さえに失敗しました。" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      bookingId: data.id,
      bookingNumber: data.booking_number || fallbackBookingNumber(),
      holdExpiresAt: data.hold_expires_at,
      holdMinutes: paySettings.holdMinutes,
      total,
    });
  }

  if (body.action === "provisional" || body.action === "confirm") {
    const ownHold = (conflicts || []).find((c) => isOwnHold(c));
    const otherBlock = blocking.filter((c) => !isOwnHold(c));
    if (!ownHold || otherBlock.length > 0) {
      return NextResponse.json(
        {
          error: ownHold
            ? "この枠はすでに予約済みです。"
            : "仮押さえの期限が切れました。もう一度日時を選び直してください。",
        },
        { status: ownHold ? 409 : 400 },
      );
    }

    if (paySettings.missingAirpayColumns) {
      return NextResponse.json(
        {
          error:
            "仮予約の列が未作成です。supabase/migrations/20261201000001_airpay_provisional.sql を実行してください。",
        },
        { status: 503 },
      );
    }
    // AirペイURLはサーバー再計算後の金額で選ぶ。
    const payUrl = findAirpayLink(paySettings.links, total);
    if (!payUrl) {
      return NextResponse.json(
        {
          error: `この金額（${Math.floor(total).toLocaleString("ja-JP")}円）のAirペイ決済リンクが未設定です。`,
        },
        { status: 400 },
      );
    }

    const currentExpiry = ownHold.hold_expires_at
      ? new Date(ownHold.hold_expires_at as string)
      : null;
    const alreadyProvisional =
      (ownHold as { hold_kind?: string | null }).hold_kind === "provisional" ||
      (currentExpiry != null &&
        currentExpiry.getTime() - Date.now() > 2 * 60 * 60 * 1000);
    const deadline =
      alreadyProvisional && currentExpiry
        ? currentExpiry
        : new Date(Date.now() + paySettings.paymentMinutes * 60 * 1000);

    const updatePayload: Record<string, unknown> = {
      status: "pending_payment",
      hold_kind: "provisional",
      hold_expires_at: deadline.toISOString(),
      guest_count: guests,
      aroma_name: aroma,
      swim_type: swimType,
      ...amounts,
      customer_name: name,
      customer_email: email,
      customer_phone: phone || null,
      updated_at: new Date().toISOString(),
    };
    if (postId) updatePayload.post_id = postId;

    const { data, error } = await writeBooking(
      admin,
      "update",
      updatePayload,
      ownHold.id as string,
    );
    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "仮予約に失敗しました。" },
        { status: 500 },
      );
    }

    const bookingNumber = data.booking_number || fallbackBookingNumber();
    if (!alreadyProvisional) {
      const mailInfo: BookingMailInfo = {
        bookingNumber,
        customerName: name,
        customerEmail: email,
        dayLabel: formatBookingDateKey(start.toISOString()),
        timeLabel: formatBookingTimeLabel(
          start.toISOString(),
          end.toISOString(),
        ),
        guests,
        totalYen: total,
        isEvent,
        eventTitle,
      };
      sendMailQuietly(
        provisionalBookingMail({
          ...mailInfo,
          deadline,
          paymentMinutes: paySettings.paymentMinutes,
          payUrl,
        }),
      );
      const storeAddress = storeMailAddress();
      if (storeAddress) {
        sendMailQuietly(
          storeNewBookingMail({ ...mailInfo, deadline }, storeAddress),
        );
      }
    }

    return NextResponse.json({
      ok: true,
      bookingId: data.id,
      bookingNumber,
      payUrl,
      paymentMinutes: paySettings.paymentMinutes,
      total,
      holdExpiresAt: data.hold_expires_at,
    });
  }

  return NextResponse.json({ error: "action が不正です。" }, { status: 400 });
}
