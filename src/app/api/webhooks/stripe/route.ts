import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { confirmPaidBooking } from "@/lib/booking/confirm-booking";
import { getStripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Stripe Webhook。
 * 登録URL: https://sauna-reserve-gold.vercel.app/api/webhooks/stripe
 * イベント: payment_intent.succeeded / payment_intent.payment_failed
 * 署名検証のため raw body をそのまま使う。
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "Stripe Webhook が未設定です。" }, { status: 503 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "署名がありません。" }, { status: 400 });
  }
  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("[stripe webhook] signature verification failed", err);
    return NextResponse.json({ error: "署名検証に失敗しました。" }, { status: 400 });
  }

  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object as Stripe.PaymentIntent;
    const bookingId = intent.metadata?.booking_id;
    if (bookingId) {
      const admin = createAdminClient();
      if (!admin) {
        // 500 を返して Stripe に再送させる。
        return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 500 });
      }
      const result = await confirmPaidBooking(admin, bookingId);
      if (!result.ok) {
        console.error("[stripe webhook] confirm failed", bookingId, result.status);
        return NextResponse.json({ error: "予約確定に失敗しました。" }, { status: 500 });
      }
    }
  }
  // payment_intent.payment_failed は仮予約のまま。期限で自動解除される。
  return NextResponse.json({ received: true });
}
