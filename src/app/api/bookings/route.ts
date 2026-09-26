import { addMinutes } from "date-fns";
import { NextResponse } from "next/server";
import { HOLD_MINUTES } from "@/lib/booking/demo-reservations";
import { countEventBookedSeats } from "@/lib/booking/event-capacity";
import {
  formatBookingOpensMessage,
  isPastCutoff,
  isWithinBookingWindow,
  tokyoDateKey,
} from "@/lib/booking/window";
import { tokyoHmFromDate } from "@/lib/booking/slots";
import {
  fetchPublicFacility,
  fetchSlotMasters,
  isSlotPublished,
} from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_FACILITY } from "@/types/database";

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  const body = (await request.json()) as {
    startIso?: string;
    guests?: number;
    aroma?: string;
    swim?: string;
    total?: number;
    extra?: number;
    action?: "hold" | "confirm" | "cancel";
    bookingId?: string;
    postId?: string;
    eventSlug?: string;
  };

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name, email")
    .eq("id", user.id)
    .maybeSingle();

  const name =
    profile?.display_name ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : user.email?.split("@")[0]) ||
    "会員";
  const email = profile?.email || user.email || "";

  if (body.action === "cancel" && body.bookingId) {
    const { data, error } = await admin
      .from("bookings")
      .update({
        status: "cancelled",
        hold_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.bookingId)
      .eq("user_id", user.id)
      .select("id, status")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "予約が見つかりません。" }, { status: 404 });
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

  if (isEvent && postId) {
    const { data: post } = await admin
      .from("posts")
      .select("booking_guests")
      .eq("id", postId)
      .maybeSingle();
    const capacity = Math.max(1, Number(post?.booking_guests) || 4);
    const booked = await countEventBookedSeats(postId, user.id);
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
    const masters = await fetchSlotMasters(admin, dayKey, dayKey);
    if (!isSlotPublished(dayKey, start.toISOString(), masters, tokyoHmFromDate(start))) {
      return NextResponse.json(
        { error: "この枠は現在受付を停止しています。" },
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
  const total = body.total ?? 0;
  const extra = body.extra ?? 0;

  // 期限切れ hold を掃除
  await admin
    .from("bookings")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("status", "pending_payment")
    .lt("hold_expires_at", new Date().toISOString());

  const { data: conflictsRaw, error: conflictErr } = await admin
    .from("bookings")
    .select("id, user_id, status, hold_expires_at, post_id")
    .not("status", "in", '("cancelled","refunded")')
    .lt("start_at", occupiedUntil.toISOString())
    .gt("occupied_until", start.toISOString());

  let conflicts = conflictsRaw;
  if (conflictErr?.message.includes("post_id")) {
    const fb = await admin
      .from("bookings")
      .select("id, user_id, status, hold_expires_at")
      .not("status", "in", '("cancelled","refunded")')
      .lt("start_at", occupiedUntil.toISOString())
      .gt("occupied_until", start.toISOString());
    conflicts = (fb.data || []).map((r) => ({ ...r, post_id: null }));
  }

  const now = Date.now();
  const activeConflicts = (conflicts || []).filter((c) => {
    if (c.user_id === user.id && c.status === "pending_payment") return false;
    if (c.status === "pending_payment" && c.hold_expires_at) {
      return new Date(c.hold_expires_at).getTime() > now;
    }
    return true;
  });

  // イベント同士は同枠OK。サウナ独占・別イベントとは衝突。
  const blocking = isEvent
    ? activeConflicts.filter((c) => (c.post_id as string | null) !== postId)
    : activeConflicts;

  if (body.action === "hold") {
    if (blocking.some((c) => c.user_id !== user.id)) {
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
      Date.now() + HOLD_MINUTES * 60 * 1000,
    ).toISOString();

    const existingHold = (conflicts || []).find(
      (c) => c.user_id === user.id && c.status === "pending_payment",
    );

    if (existingHold) {
      const updatePayload: Record<string, unknown> = {
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        occupied_until: occupiedUntil.toISOString(),
        guest_count: guests,
        customer_name: name,
        customer_email: email,
        aroma_name: aroma,
        swim_type: swimType,
        base_amount_yen: total - extra,
        options_amount_yen: extra,
        total_amount_yen: total,
        hold_expires_at: holdExpiresAt,
        updated_at: new Date().toISOString(),
      };
      if (postId) updatePayload.post_id = postId;

      let { data, error } = await admin
        .from("bookings")
        .update(updatePayload)
        .eq("id", existingHold.id)
        .select("id, hold_expires_at")
        .single();

      if (error && error.message.includes("post_id")) {
        delete updatePayload.post_id;
        const fb = await admin
          .from("bookings")
          .update(updatePayload)
          .eq("id", existingHold.id)
          .select("id, hold_expires_at")
          .single();
        data = fb.data;
        error = fb.error;
      }

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        bookingId: data!.id,
        holdExpiresAt: data!.hold_expires_at,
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
      user_id: user.id,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      occupied_until: occupiedUntil.toISOString(),
      guest_count: guests,
      customer_name: name,
      customer_email: email,
      status: "pending_payment",
      aroma_name: aroma,
      swim_type: swimType,
      base_amount_yen: total - extra,
      options_amount_yen: extra,
      total_amount_yen: total,
      hold_expires_at: holdExpiresAt,
    };
    if (postId) insertPayload.post_id = postId;

    let { data, error } = await admin
      .from("bookings")
      .insert(insertPayload)
      .select("id, hold_expires_at")
      .single();

    if (error && error.message.includes("post_id")) {
      delete insertPayload.post_id;
      const fb = await admin
        .from("bookings")
        .insert(insertPayload)
        .select("id, hold_expires_at")
        .single();
      data = fb.data;
      error = fb.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      bookingId: data!.id,
      holdExpiresAt: data!.hold_expires_at,
    });
  }

  if (body.action === "confirm") {
    const ownHold = (conflicts || []).find(
      (c) => c.user_id === user.id && c.status === "pending_payment",
    );
    const otherBlock = blocking.filter((c) => c.user_id !== user.id);
    if (otherBlock.length > 0) {
      return NextResponse.json(
        { error: "この枠はすでに予約済みです。" },
        { status: 409 },
      );
    }

    if (ownHold) {
      const updatePayload: Record<string, unknown> = {
        status: "confirmed",
        hold_expires_at: null,
        guest_count: guests,
        aroma_name: aroma,
        swim_type: swimType,
        base_amount_yen: total - extra,
        options_amount_yen: extra,
        total_amount_yen: total,
        customer_name: name,
        customer_email: email,
        updated_at: new Date().toISOString(),
      };
      if (postId) updatePayload.post_id = postId;

      let { data, error } = await admin
        .from("bookings")
        .update(updatePayload)
        .eq("id", ownHold.id)
        .select("id")
        .single();

      if (error && error.message.includes("post_id")) {
        delete updatePayload.post_id;
        const fb = await admin
          .from("bookings")
          .update(updatePayload)
          .eq("id", ownHold.id)
          .select("id")
          .single();
        data = fb.data;
        error = fb.error;
      }

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, bookingId: data!.id });
    }

    const insertPayload: Record<string, unknown> = {
      user_id: user.id,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      occupied_until: occupiedUntil.toISOString(),
      guest_count: guests,
      customer_name: name,
      customer_email: email,
      status: "confirmed",
      aroma_name: aroma,
      swim_type: swimType,
      base_amount_yen: total - extra,
      options_amount_yen: extra,
      total_amount_yen: total,
    };
    if (postId) insertPayload.post_id = postId;

    let { data, error } = await admin
      .from("bookings")
      .insert(insertPayload)
      .select("id")
      .single();

    if (error && error.message.includes("post_id")) {
      delete insertPayload.post_id;
      const fb = await admin
        .from("bookings")
        .insert(insertPayload)
        .select("id")
        .single();
      data = fb.data;
      error = fb.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, bookingId: data!.id });
  }

  return NextResponse.json({ error: "action が不正です。" }, { status: 400 });
}
