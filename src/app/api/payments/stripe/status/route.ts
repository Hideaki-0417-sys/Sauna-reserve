import { NextResponse } from "next/server";
import { confirmPaidBooking } from "@/lib/booking/confirm-booking";
import { getStripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * 支払い状態の確認（完了画面・3Dセキュア戻り用）。
 * PaymentIntent が succeeded なら、Webhook 到着前でも予約を確定させる（冪等）。
 */
export async function GET(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe が未設定です。", stripeConfigured: false },
      { status: 503 },
    );
  }
  const paymentIntentId = new URL(request.url).searchParams.get("payment_intent");
  if (!paymentIntentId || !paymentIntentId.startsWith("pi_")) {
    return NextResponse.json({ error: "payment_intent が必要です。" }, { status: 400 });
  }
  try {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    let bookingStatus: string | null = null;
    const bookingId = intent.metadata?.booking_id;
    if (intent.status === "succeeded" && bookingId) {
      const admin = createAdminClient();
      if (admin) {
        const result = await confirmPaidBooking(admin, bookingId);
        bookingStatus = result.status;
      }
    }
    return NextResponse.json({
      ok: true,
      paymentStatus: intent.status,
      bookingStatus,
      bookingNumber: intent.metadata?.booking_number || null,
      amount: intent.amount,
    });
  } catch (err) {
    console.error("[stripe] status retrieve failed", err);
    return NextResponse.json(
      { error: "支払い状態を確認できませんでした。" },
      { status: 502 },
    );
  }
}
