import { NextResponse } from "next/server";
import { calcServerPrice } from "@/lib/booking/server-pricing";
import { fetchPublicFacility } from "@/lib/facility-public";
import { getStripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * 仮押さえ済み予約に対する Stripe PaymentIntent を作成する。
 * 金額はクライアント送信値を信用せず、予約内容からサーバー側で再計算する。
 * ゲストは予約時のメールアドレス一致、会員は user_id 一致で本人確認する。
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe が未設定です。", stripeConfigured: false },
      { status: 503 },
    );
  }
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    bookingId?: string;
    guestEmail?: string;
  };
  const bookingId = (body.bookingId || "").trim();
  if (!bookingId) {
    return NextResponse.json({ error: "bookingId が必要です。" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  const selectFull =
    "id, user_id, customer_name, customer_email, guest_count, aroma_name, swim_type, status, hold_expires_at, booking_number, post_id, total_amount_yen";
  let res = await admin
    .from("bookings")
    .select(selectFull)
    .eq("id", bookingId)
    .maybeSingle();
  if (
    res.error &&
    (res.error.message.includes("booking_number") ||
      res.error.message.includes("post_id"))
  ) {
    res = await admin
      .from("bookings")
      .select(
        "id, user_id, customer_name, customer_email, guest_count, aroma_name, swim_type, status, hold_expires_at, total_amount_yen",
      )
      .eq("id", bookingId)
      .maybeSingle();
  }
  if (res.error || !res.data) {
    return NextResponse.json({ error: "予約が見つかりません。" }, { status: 404 });
  }
  const booking = res.data as unknown as {
    id: string;
    user_id: string | null;
    customer_name: string;
    customer_email: string | null;
    guest_count: number;
    aroma_name: string | null;
    swim_type: string | null;
    status: string;
    hold_expires_at: string | null;
    booking_number?: string | null;
    post_id?: string | null;
    total_amount_yen: number;
  };

  const guestEmail = (body.guestEmail || "").trim().toLowerCase();
  const isOwner = user
    ? booking.user_id === user.id
    : !booking.user_id &&
      Boolean(guestEmail) &&
      (booking.customer_email || "").toLowerCase() === guestEmail;
  if (!isOwner) {
    return NextResponse.json({ error: "予約が見つかりません。" }, { status: 404 });
  }
  if (booking.status !== "pending_payment") {
    return NextResponse.json(
      { error: "この予約はお支払い手続き中ではありません。" },
      { status: 409 },
    );
  }
  if (
    !booking.hold_expires_at ||
    new Date(booking.hold_expires_at).getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { error: "仮押さえの期限が切れました。もう一度日時を選び直してください。" },
      { status: 400 },
    );
  }

  // 金額をサーバー側で再計算する（イベントは単価×人数、通常は基本＋追加＋オプション）。
  const facility = await fetchPublicFacility(admin);
  const isEvent = Boolean(booking.post_id);
  let eventPriceYen: number | null = null;
  if (isEvent && booking.post_id) {
    const { data: post } = await admin
      .from("posts")
      .select("booking_price_yen")
      .eq("id", booking.post_id)
      .maybeSingle();
    eventPriceYen =
      (post as { booking_price_yen?: number | null } | null)
        ?.booking_price_yen ?? null;
  }
  const price = await calcServerPrice(admin, facility, {
    guests: booking.guest_count,
    isEvent,
    eventPriceYen,
    aromaName: booking.aroma_name || undefined,
    swim: booking.swim_type || "bring",
  });
  const total = Math.floor(price.total);
  if (total <= 0) {
    return NextResponse.json({ error: "金額を計算できませんでした。" }, { status: 400 });
  }

  // 決済手続き（3Dセキュア等）の間、仮押さえが切れないよう最低20分確保する。
  const minHoldUntil = Date.now() + 20 * 60 * 1000;
  const holdUntil = Math.max(
    new Date(booking.hold_expires_at).getTime(),
    minHoldUntil,
  );
  const amountPatch: Record<string, unknown> = {
    base_amount_yen: price.baseAmount,
    options_amount_yen: price.optionsAmount,
    menu_amount_yen: price.menuAmount,
    total_amount_yen: total,
    hold_expires_at: new Date(holdUntil).toISOString(),
    updated_at: new Date().toISOString(),
  };
  let patchRes = await admin
    .from("bookings")
    .update(amountPatch)
    .eq("id", booking.id)
    .eq("status", "pending_payment");
  if (patchRes.error?.message.includes("menu_amount_yen")) {
    delete amountPatch.menu_amount_yen;
    patchRes = await admin
      .from("bookings")
      .update(amountPatch)
      .eq("id", booking.id)
      .eq("status", "pending_payment");
  }

  try {
    const intent = await stripe.paymentIntents.create({
      amount: total,
      currency: "jpy",
      allowed_payment_method_types: ["card"],
      receipt_email: booking.customer_email || undefined,
      description: `sauna ENTO 予約${booking.booking_number ? ` ${booking.booking_number}` : ""}`,
      metadata: {
        booking_id: booking.id,
        booking_number: booking.booking_number || "",
      },
    });
    return NextResponse.json({
      ok: true,
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      total,
      bookingNumber: booking.booking_number || null,
      holdExpiresAt: new Date(holdUntil).toISOString(),
    });
  } catch (err) {
    console.error("[stripe] intent create failed", err);
    return NextResponse.json(
      { error: "決済の準備に失敗しました。もう一度お試しください。" },
      { status: 502 },
    );
  }
}
